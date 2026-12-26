const $ = id => document.getElementById(id);
const editor = $("editor"), title = $("title");
let current = null, timer = null, history = [], rules = [];

const say = text => $("status").textContent = text;

async function api(path, method = "GET", body) {
  const res = await fetch("/api/" + path, {
    method,
    headers: method === "GET" ? {} : { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body || {})
  });
  if (!res.ok) { say("سرور سے رابطہ نہیں ہوا"); throw new Error(res.status); }
  return res.json();
}

function row(label, onOpen, onDelete) {
  const li = document.createElement("li");
  const span = document.createElement("span");
  const del = document.createElement("button");
  span.textContent = label;
  span.onclick = onOpen;
  del.textContent = "×";
  del.title = "حذف کریں";
  del.onclick = onDelete;
  li.append(span, del);
  return li;
}

async function refresh() {
  const docs = await api("docs");
  $("list").replaceChildren(...docs.map(d => {
    const li = row(d.title || "بلا عنوان", () => open(d.id), () => remove(d.id));
    if (d.id === current) li.className = "on";
    return li;
  }));
  return docs;
}

async function save() {
  clearTimeout(timer);
  timer = null;
  if (!current) return;
  await api("docs/" + current, "PUT", { title: title.value, body: editor.value });
  say("محفوظ ہو گیا");
  await refresh();
}

function changed() {
  say("…");
  clearTimeout(timer);
  timer = setTimeout(save, 700);
}

async function open(id) {
  if (timer) await save();
  const doc = await api("docs/" + id);
  current = doc.id;
  title.value = doc.title;
  editor.value = doc.body;
  history = [];
  await refresh();
}

async function create() {
  if (timer) await save();
  await open((await api("docs", "POST")).id);
}

async function remove(id) {
  if (!confirm("یہ تحریر حذف کریں؟")) return;
  if (id === current) { clearTimeout(timer); timer = null; current = null; }
  await api("docs/" + id, "DELETE");
  const docs = await refresh();
  if (!current) docs.length ? await open(docs[0].id) : await create();
}

const snapshot = () => history.push(editor.value) > 100 && history.shift();

function setText(value) {
  snapshot();
  editor.value = value;
  changed();
}

function undo() {
  if (!history.length) return;
  editor.value = history.pop();
  changed();
}

editor.addEventListener("beforeinput", snapshot);
editor.oninput = title.oninput = changed;
$("new").onclick = create;
$("undo").onclick = undo;
refresh().then(docs => docs.length ? open(docs[0].id) : create());

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
let recog = null, listening = false;

function write(text) {
  snapshot();
  const start = editor.selectionStart, end = editor.selectionEnd;
  const before = editor.value.slice(0, start);
  const gap = before && !/\s$/.test(before) && !/^[۔،؟!\n]/.test(text) ? " " : "";
  editor.setRangeText(gap + text, start, end, "end");
  changed();
}

function setMic(on) {
  listening = on;
  $("mic").setAttribute("aria-pressed", on);
  $("mic").textContent = on ? "روکیں" : "بولنا شروع کریں";
  if (!on) $("live").textContent = "";
}

function startMic() {
  if (!Speech) return say("آواز کے لیے Chrome یا Edge استعمال کریں");
  recog = new Speech();
  recog.lang = "ur-PK";
  recog.continuous = true;
  recog.interimResults = true;
  recog.onresult = e => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const text = e.results[i][0].transcript.trim();
      if (e.results[i].isFinal) heard(text);
      else interim += text + " ";
    }
    $("live").textContent = interim;
  };
  recog.onerror = e => {
    if (e.error === "no-speech") return;
    say(e.error === "not-allowed" ? "مائیک کی اجازت دیں" : "آواز میں مسئلہ: " + e.error);
    setMic(false);
  };
  recog.onend = () => listening && recog.start();
  recog.start();
  setMic(true);
}

function stopMic() {
  setMic(false);
  recog.stop();
}

let heard = write;
$("mic").onclick = () => listening ? stopMic() : startMic();

const commands = {
  "نئی لائن": () => write("\n"),
  "فل اسٹاپ": () => write("۔"),
  "ختمہ": () => write("۔"),
  "کوما": () => write("،"),
  "سوالیہ نشان": () => write("؟"),
  "آخری لفظ مٹاؤ": () => setText(editor.value.replace(/\s*\S+\s*$/, "")),
  "واپس کرو": undo,
  "لکھنا بند کرو": stopMic,
  "درست کرو": () => $("fix").click(),
  "ٹھیک کرو": () => $("fix").click()
};

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordPattern = w => new RegExp(`(?<![\\p{L}\\p{M}])${escape(w)}(?![\\p{L}\\p{M}])`, "gu");
const applyRules = text => rules.reduce((t, r) => t.replace(wordPattern(r.wrong), () => r.right), text);

heard = text => {
  const clean = text.replace(/[۔.!?؟]+$/, "").trim();
  if (commands[clean]) return commands[clean]();
  const swap = clean.match(/^(.+?) کی جگہ (.+?) (?:لکھو|لکھ دو|کرو|کر دو)$/);
  if (swap) return replaceWord(swap[1], swap[2]);
  write(applyRules(text.replace(/^یہ لکھ (?:دو|دے|دیں)\s*/, "")));
};

function replaceWord(wrong, right) {
  if (!wordPattern(wrong).test(editor.value)) return say(`«${wrong}» نہیں ملا`);
  setText(editor.value.replace(wordPattern(wrong), () => right));
  addRule(wrong, right);
}

function showRules(list) {
  rules = list;
  $("rules").replaceChildren(...list.map(r =>
    row(`${r.wrong} ← ${r.right}`, null, async () => showRules(await api("rules", "DELETE", { wrong: r.wrong })))));
}

async function addRule(wrong, right) {
  showRules(await api("rules", "POST", { wrong, right }));
}

$("addRule").onclick = async () => {
  const wrong = $("wrong").value.trim(), right = $("right").value.trim();
  if (!wrong || !right) return say("دونوں لفظ لکھیں");
  await addRule(wrong, right);
  $("wrong").value = $("right").value = "";
};

api("rules").then(showRules);

$("fix").onclick = async () => {
  const id = current, original = editor.value;
  say("درست کیا جا رہا ہے…");
  const result = await api("correct", "POST", { text: original });
  if (id !== current || editor.value !== original) return say("تحریر بدل گئی، دوبارہ کوشش کریں");
  setText(result.text);
  say(result.ai ? "درست ہو گیا" : "صرف لغت لاگو ہوئی (AI key سیٹ نہیں)");
};

$("copy").onclick = async () => {
  await navigator.clipboard.writeText(editor.value);
  say("کاپی ہو گیا");
};

$("download").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([editor.value], { type: "text/plain;charset=utf-8" }));
  link.download = (title.value || "تحریر") + ".txt";
  link.click();
  URL.revokeObjectURL(link.href);
};
