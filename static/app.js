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
