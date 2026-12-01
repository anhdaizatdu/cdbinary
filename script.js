// ================== CẤU HÌNH ==================
const AUTO_DELAY = 1300;          // thời gian giữa các bước khi bấm "Tự chạy" (mili giây)
const SPEEDS = [1, 1.5, 2, 3];    // các mức tốc độ của nút "Tốc độ"
const MUSIC_VOLUME = 0.15;        // âm lượng nhạc nền (0 → 1), 0.15 = 15%
const TING_VOLUME = 0.25;         // âm lượng tiếng "ting" mỗi bước
// ===============================================

const $ = (id) => document.getElementById(id);
let speed = 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms / speed));

// ---------- Nhạc nền: phát ngay khi mở web, lặp lại liên tục ----------
const music = $("music");
music.volume = MUSIC_VOLUME;
let musicOn = true;
function playMusic() {
  if (musicOn) music.play().catch(() => {});
}
playMusic();
// Trình duyệt chặn tự phát nhạc khi chưa có thao tác → phát ở lần bấm/gõ phím đầu tiên
["click", "keydown"].forEach((ev) =>
  document.addEventListener(ev, function first() {
    playMusic();
    document.removeEventListener(ev, first);
  })
);
function toggleMusic() {
  musicOn = !musicOn;
  $("btnMusic").classList.toggle("off", !musicOn);
  if (musicOn) music.play().catch(() => {}); else music.pause();
}
$("btnMusic").addEventListener("click", (e) => { e.stopPropagation(); toggleMusic(); });

// ---------- Tiếng "ting" (không cần file) ----------
let audioCtx = null;
function tone(freq, start, dur, vol) {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, audioCtx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + start + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(audioCtx.currentTime + start);
  osc.stop(audioCtx.currentTime + start + dur);
}
function ting(final = false) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (final) {
      tone(1047, 0, 0.35, TING_VOLUME);      // Đô
      tone(1319, 0.12, 0.35, TING_VOLUME);   // Mi
      tone(1568, 0.24, 0.6, TING_VOLUME);    // Son
    } else {
      tone(1319, 0, 0.25, TING_VOLUME);
      tone(1760, 0.07, 0.3, TING_VOLUME * 0.7);
    }
  } catch (e) { /* trình duyệt không hỗ trợ thì bỏ qua */ }
}

// ---------- Chuyển trang ----------
let currentPage = "home";
function go(page) {
  stopAuto();
  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  $(page).classList.add("active");
  currentPage = page;
  if (page === "bin") bin.reset();
  if (page === "dec") dec.reset();
}
document.querySelectorAll("[data-go]").forEach((b) =>
  b.addEventListener("click", () => go(b.dataset.go))
);

function makeCell(cls, html, hidden = true) {
  const el = document.createElement("div");
  el.className = "cell " + cls + (hidden ? " hidden-cell" : "");
  el.innerHTML = `<span>${html}</span>`;
  return el;
}
const show = (el) => el.classList.remove("hidden-cell");

// ================== NHỊ PHÂN → THẬP PHÂN ==================
const bin = {
  bits: "110011",
  steps: [],
  index: 0,

  reset() {
    const grid = $("binGrid");
    const n = this.bits.length;
    grid.innerHTML = "";
    grid.style.gridTemplateColumns = `auto repeat(${n}, 1fr)`;
    $("binResult").className = "result" + (n > 6 ? " long" : "");
    $("binResult").innerHTML = "";

    const label = (t) => {
      const el = document.createElement("div");
      el.className = "row-label";
      el.textContent = t;
      grid.appendChild(el);
    };

    // Hàng 1: các chữ số nhị phân (hiện ngay từ đầu)
    label("Số nhị phân");
    const digits = [...this.bits].map((d) => {
      const c = makeCell("digit" + (d === "1" ? " one" : ""), d, false);
      grid.appendChild(c);
      return c;
    });

    // Hàng 2: luỹ thừa của 2 tương ứng
    label("Luỹ thừa của 2");
    const powers = [...this.bits].map((_, i) => {
      const c = makeCell("power", `2<sup>${n - 1 - i}</sup>`);
      grid.appendChild(c);
      return c;
    });

    // Hàng 3: phép nhân
    label("Phép nhân");
    const mults = [...this.bits].map((d, i) => {
      const c = makeCell("mult", `${d} × 2<sup>${n - 1 - i}</sup>`);
      grid.appendChild(c);
      return c;
    });

    // Hàng 4: giá trị
    label("Giá trị");
    const values = [...this.bits].map((d, i) => {
      const v = Number(d) * 2 ** (n - 1 - i);
      const c = makeCell("val" + (d === "1" ? " one" : ""), "= " + v);
      grid.appendChild(c);
      return c;
    });

    // Các bước mô phỏng
    this.steps = [];
    // Bước: hiện luỹ thừa từ phải sang trái (bắt đầu từ 2^0)
    for (let i = n - 1; i >= 0; i--) {
      this.steps.push(() => { show(powers[i]); ting(); });
    }
    // Bước: từng cột nhân chữ số với luỹ thừa, ra giá trị
    for (let i = 0; i < n; i++) {
      this.steps.push(async () => {
        document.querySelectorAll("#binGrid .focus").forEach((e) => e.classList.remove("focus"));
        digits[i].classList.add("focus");
        powers[i].classList.add("focus");
        show(mults[i]);
        ting();
        await sleep(500);
        show(values[i]);
      });
    }
    // Bước cuối: cộng lại ra kết quả
    this.steps.push(() => {
      document.querySelectorAll("#binGrid .focus").forEach((e) => e.classList.remove("focus"));
      const terms = [...this.bits].map((d, i) => Number(d) * 2 ** (n - 1 - i));
      const total = terms.reduce((a, b) => a + b, 0);
      const res = $("binResult");
      res.innerHTML =
        `<span class="term">${this.bits}<sub>2</sub>&nbsp;=&nbsp;</span>` +
        terms.map((t, k) => `<span class="term" style="animation-delay:${0.15 * (k + 1)}s">${k ? "&nbsp;+&nbsp;" : ""}${t}</span>`).join("") +
        `<span class="term hl" style="animation-delay:${0.15 * (n + 1)}s">&nbsp;=&nbsp;${total}<sub>10</sub></span>`;
      res.classList.add("show");
      ting(true);
    });

    this.index = 0;
    updateButtons();
  },

  async next() {
    if (this.index >= this.steps.length) return false;
    await this.steps[this.index++]();
    updateButtons();
    return this.index < this.steps.length;
  },
};

$("binApply").addEventListener("click", () => {
  const v = $("binInput").value.trim();
  if (!/^[01]{1,8}$/.test(v)) { alert("Hãy nhập số nhị phân gồm 1 đến 8 chữ số 0 và 1."); return; }
  bin.bits = v;
  stopAuto();
  bin.reset();
});
$("binReset").addEventListener("click", () => { stopAuto(); bin.reset(); });
$("binNext").addEventListener("click", () => bin.next());

// ================== THẬP PHÂN → NHỊ PHÂN ==================
const dec = {
  number: 13,
  steps: [],
  index: 0,

  reset() {
    const body = $("decBody");
    body.innerHTML = "";
    $("decArrow").className = "up-arrow";
    $("decResult").className = "result side";
    $("decResult").innerHTML = "";

    // Tính sẵn các phép chia
    const rows = [];
    let x = this.number;
    do {
      rows.push([x, Math.floor(x / 2), x % 2]);
      x = Math.floor(x / 2);
    } while (x > 0);
    // Nhiều phép chia thì thu nhỏ hàng cho vừa khung
    body.closest("table").style.setProperty("--rows", Math.max(rows.length, 4));

    const remainderCells = [];
    this.steps = rows.map(([a, q, r]) => () => {
      const tr = document.createElement("tr");
      const cells = [makeCell("q", `${a} : 2`), makeCell("q", q), makeCell("r", r)];
      cells.forEach((c) => {
        const td = document.createElement("td");
        td.appendChild(c);
        tr.appendChild(td);
      });
      body.appendChild(tr);
      remainderCells.push(cells[2]);
      ting();
      requestAnimationFrame(() => requestAnimationFrame(() => cells.forEach(show)));
    });

    // Bước cuối: mũi tên đi lên, đọc số dư từ dưới lên
    this.steps.push(async () => {
      $("decArrow").classList.add("show");
      const res = $("decResult");
      res.innerHTML = `<span class="term">${this.number}<sub>10</sub>&nbsp;=&nbsp;</span><span class="hl" id="decBits"></span>`;
      res.classList.add("show");
      await sleep(700);
      for (let i = remainderCells.length - 1; i >= 0; i--) {
        remainderCells.forEach((c) => c.classList.remove("read"));
        remainderCells[i].classList.add("read");
        const s = document.createElement("span");
        s.className = "term";
        s.textContent = remainderCells[i].textContent;
        $("decBits").appendChild(s);
        ting();
        await sleep(600);
      }
      remainderCells.forEach((c) => c.classList.remove("read"));
      const sub = document.createElement("sub");
      sub.textContent = "2";
      $("decBits").appendChild(sub);
      ting(true);
    });

    this.index = 0;
    updateButtons();
  },

  async next() {
    if (this.index >= this.steps.length) return false;
    await this.steps[this.index++]();
    updateButtons();
    return this.index < this.steps.length;
  },
};

$("decApply").addEventListener("click", () => {
  const v = Number($("decInput").value.trim());
  if (!Number.isInteger(v) || v < 1 || v > 255) { alert("Hãy nhập số tự nhiên từ 1 đến 255."); return; }
  dec.number = v;
  stopAuto();
  dec.reset();
});
$("decReset").addEventListener("click", () => { stopAuto(); dec.reset(); });
$("decNext").addEventListener("click", () => dec.next());

// ---------- Nút trạng thái ----------
function updateButtons() {
  $("binNext").disabled = bin.index >= bin.steps.length;
  $("decNext").disabled = dec.index >= dec.steps.length;
}

// ---------- Tự chạy ----------
let autoTimer = null;
function stopAuto() {
  clearTimeout(autoTimer);
  autoTimer = null;
  $("binAuto").classList.remove("active");
  $("decAuto").classList.remove("active");
  $("binAuto").textContent = "Tự chạy";
  $("decAuto").textContent = "Tự chạy";
}
function startAuto(sim, btn) {
  if (autoTimer) { stopAuto(); return; }
  if (sim.index >= sim.steps.length) sim.reset();
  btn.classList.add("active");
  btn.textContent = "Dừng";
  const loop = async () => {
    const more = await sim.next();
    if (more && autoTimer) autoTimer = setTimeout(loop, AUTO_DELAY / speed);
    else stopAuto();
  };
  autoTimer = setTimeout(loop, 200);
}
// ---------- Nút tốc độ (dùng chung cho cả 2 trang) ----------
function changeSpeed() {
  speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
  ["binSpeed", "decSpeed"].forEach((id) => ($(id).textContent = `Tốc độ ${speed}x`));
}
$("binSpeed").addEventListener("click", changeSpeed);
$("decSpeed").addEventListener("click", changeSpeed);

$("binAuto").addEventListener("click", () => startAuto(bin, $("binAuto")));
$("decAuto").addEventListener("click", () => startAuto(dec, $("decAuto")));

// ---------- Phím tắt ----------
// Space hoặc → : bước tiếp | R : làm lại | S : tốc độ | M : nhạc | Esc : về trang chính
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") {
    if (e.key === "Enter") $(currentPage + "Apply")?.click();
    return;
  }
  if (e.key === "m" || e.key === "M") { toggleMusic(); return; }
  if (currentPage === "home") return;
  if (e.key === "s" || e.key === "S") { changeSpeed(); return; }
  const sim = currentPage === "bin" ? bin : dec;
  if (e.code === "Space" || e.key === "ArrowRight") { e.preventDefault(); sim.next(); }
  else if (e.key === "r" || e.key === "R") { stopAuto(); sim.reset(); }
  else if (e.key === "Escape") go("home");
});

// Bỏ chọn nút sau khi bấm, để phím Space không bấm lặp lại nút đó
document.addEventListener("click", (e) => e.target.closest("button")?.blur());