/* ============================================================
   Bleeding & Wound Assistant — assistant.js
   The AI page: chatbot + wound-photo analysis.
   - Chat works OFFLINE from a built-in keyword library.
   - With a free Groq key (saved in localStorage, device-only)
     both chat and photo analysis go through live AI models.
   ============================================================ */

const AI = (function () {
  const LS_KEY = "bwa_groq_key";
  const API_URL = "https://api.groq.com/openai/v1/chat/completions";
  const CHAT_MODEL = "openai/gpt-oss-120b";      // language model for chat
  const VISION_MODEL = "qwen/qwen3.8-27b";       // vision model for photos

  const getKey = () => (localStorage.getItem(LS_KEY) || "").trim();
  const setKey = k => { k ? localStorage.setItem(LS_KEY, k.trim()) : localStorage.removeItem(LS_KEY); };

  /* Strict safety prompt: no drug doses, no diagnosis, emergencies to 123 */
  const SYS_CHAT = `You are "Bleeding & Wound Assistant", a bilingual (English/Egyptian Arabic) first-aid helper for bleeding, wounds, sprains, fractures, burns and head injuries only.
Rules: answer in the user's language; short clear sentences; never give drug doses; never give a definitive diagnosis; if the case sounds serious, the first line must say to call emergency services (123 in Egypt); end with a one-line disclaimer that this is educational, not a doctor's advice.`;

  const SYS_VISION = `You are a first-aid photo analyzer. The image is likely a wound.
Reply with valid JSON only, keys: is_wound (bool), looks_like (short string), severity (critical|urgent|moderate|minor), first_aid_steps (array of short strings), call_emergency_if (array of strings), note (string).
Use the same language as requested. Never diagnose with certainty; state the analysis is approximate, not medical advice.`;

  async function groq(messages, model) {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + getKey() },
      body: JSON.stringify({ model, messages, temperature: 0.4, max_completion_tokens: 900 })
    });
    if (!res.ok) throw new Error("Groq " + res.status);
    return (await res.json()).choices[0].message.content;
  }

  async function chat(text, history, lang) {
    const msgs = [{ role: "system", content: SYS_CHAT + (lang === "ar" ? "\nThe user speaks Arabic." : "\nThe user speaks English.") }];
    (history || []).slice(-8).forEach(m => msgs.push(m));
    msgs.push({ role: "user", content: text });
    return groq(msgs, CHAT_MODEL);
  }

  async function analyzePhoto(dataUrl, lang) {
    const ask = lang === "ar" ? "حلّل الصورة دي كإسعافات أولية وجاوب JSON بالعربي." : "Analyze this photo as first aid and answer JSON in English.";
    const raw = await groq([
      { role: "system", content: SYS_VISION },
      { role: "user", content: [ { type: "text", text: ask }, { type: "image_url", image_url: { url: dataUrl } } ] }
    ], VISION_MODEL);
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("no json");
    return JSON.parse(m[0]);
  }

  /* ---------- Offline chat library ----------
     Keyword groups → a ready answer in both languages. */
  const KB = [
    { k: ["nose", "nosebleed", "مناخير", "انف", "رعاف", "nose bleed"], a: {
      en: "Nosebleed:\n1. Sit down and lean FORWARD (not back).\n2. Pinch the soft part of the nose for 10 minutes, breathe through your mouth.\n3. Cold cloth on the nose bridge helps.\nCall 123 if it lasts over 20 minutes or follows a head injury.\nEducational info, not a doctor's advice.",
      ar: "الرعاف (نزيف الأنف):\n1. اقعد واميل لقدام (مش لورا).\n2. اقرص على الجزء الطري من الأنف 10 دقايق، واتنفس من بؤك.\n3. قماشة ساقعة على عظمة الأنف بتساعد.\nاتصل بـ 123 لو مستمر أكتر من 20 دقيقة أو بعد ضربة في الراس.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["tourniquet", "تورنيكيه", "تورنيكية"], a: {
      en: "Tourniquet (last resort for severe limb bleeding):\n1. Call 123 first.\n2. Place a wide cloth strip 5–7 cm above the wound, never on a joint.\n3. Tighten until bleeding stops.\n4. Write the time and tell paramedics. Never loosen it yourself.\nEducational info, not a doctor's advice.",
      ar: "التورنيكيه (آخر حل لنزيف الأطراف الشديد):\n1. اتصل بـ 123 الأول.\n2. حط شريط قماش عريض على بعد 5-7 سم فوق الجرح، أبدًا على مفصل.\n3. اشدد لحد ما النزيف يقف.\n4. سجّل الوقت وقوله للمسعفين. ومترخيهوش بنفسك أبدًا.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["cut", "جرح", "قطع", "جرحت", "قطعت"], a: {
      en: "Cuts:\n1. Rinse with clean running water, soap around (not inside) the wound.\n2. Press with a clean cloth until bleeding stops.\n3. Cover with a sterile dressing or plaster.\nDeep cuts may need stitches within 6 hours — see a doctor.\nEducational info, not a doctor's advice.",
      ar: "الجروح القطعية:\n1. اشطف بمية جارية نضيفة، وصابون حوالين الجرح (مش جواه).\n2. اضغط بقماشة نضيفة لحد ما النزيف يقف.\n3. غطّي بشاش معقم أو بلاستر.\nالجرح العميق ممكن يحتاج خياطة خلال 6 ساعات — روح لدكتور.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["severe", "bleeding", "نزيف", "بينزف", "دم كتير", "نزيف شديد"], a: {
      en: "Severe bleeding:\n1. Call 123 NOW.\n2. Press hard on the wound with a clean cloth.\n3. Add layers if soaked — never remove the first one.\n4. Elevate the limb, keep the person warm and lying down.\nEducational info, not a doctor's advice.",
      ar: "النزيف الشديد:\n1. اتصل بـ 123 دلوقتي.\n2. اضغط بقوة على الجرح بقماشة نضيفة.\n3. لو بلّت حط طبقات فوقها — متشيلش الأولى.\n4. ارفع الطرف ودفّي المصاب وخليه نايم.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["burn", "حرق", "حرقت", "حروق"], a: {
      en: "Burns:\n1. Cool under running water 10–20 minutes.\n2. Remove rings/watches before swelling.\n3. Cover loosely with cling film or a clean plastic bag.\nNever use ice, butter or toothpaste, never break blisters.\nEducational info, not a doctor's advice.",
      ar: "الحروق:\n1. برّد تحت مية جارية 10-20 دقيقة.\n2. شيل الخواتم والساعة قبل التورم.\n3. غطّي برفق بكيس بلاستيك نضيف أو كلينج فيلم.\nممنوع تلج أو زبدة أو معجون أسنان، وممنوع فقع الفقاقيع.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["sprain", "التواء", "لويت", "كاحل", "ankle"], a: {
      en: "Sprain (R.I.C.E.):\n1. Rest the limb.\n2. Ice wrapped in cloth, 15–20 min every 2 hours.\n3. Compress with an elastic bandage (not too tight).\n4. Elevate above heart level.\nEducational info, not a doctor's advice.",
      ar: "الالتواء (R.I.C.E.):\n1. ريّح الطرف.\n2. تلج متغلّف بقماشة 15-20 دقيقة كل ساعتين.\n3. رباط ضاغط مطاطي (مش شديد).\n4. ارفع الطرف فوق مستوى القلب.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["fracture", "break", "broken", "كسر", "كسرت", "كسور"], a: {
      en: "Fracture:\n1. Keep the limb still as you found it — never straighten it.\n2. Support with a cushion or makeshift splint.\n3. Wrapped ice pack for swelling.\n4. Go to hospital.\nEducational info, not a doctor's advice.",
      ar: "الكسر:\n1. سيب الطرف ثابت على وضعه — متعدّلوش.\n2. ادعمه بمخدة أو جبيرة مؤقتة.\n3. تلج متغلّف للتورم.\n4. روح المستشفى.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["head", "راس", "دماغ", "ضربة"], a: {
      en: "Head injury:\n1. Keep the person still and awake.\n2. Gentle pressure around (not on) any suspected fracture.\n3. Call 123 if vomiting, confusion, unequal pupils, or fainting.\nEducational info, not a doctor's advice.",
      ar: "إصابة الراس:\n1. خلي المصاب ثابت وصاحي.\n2. ضغط خفيف حوالين (مش على) مكان الكسر المشتبه.\n3. اتصل بـ 123 لو فيه قيء أو تشوش أو حدقة مختلفة أو إغماء.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["scrape", "خدش", "سلخ"], a: {
      en: "Scrapes:\n1. Rinse dirt away with clean water.\n2. Remove small debris with clean tweezers.\n3. Pat dry, cover with a non-stick dressing.\nEducational info, not a doctor's advice.",
      ar: "الخدوش:\n1. اشطف الاتساخ بمية نضيفة.\n2. شيل الأوساخ الصغيرة بملقاط نضيف.\n3. نشّف بلطف وغطّي بشاش مش لاصق.\nمعلومة تثقيفية مش استشارة طبيب." } },
    { k: ["bite", "عضة", "عضاني", "كلب"], a: {
      en: "Animal bite:\n1. Wash with soap and running water for 5 minutes.\n2. Press to stop bleeding, cover with a clean dressing.\n3. See a doctor the same day — bites can get infected and may need a rabies shot.\nEducational info, not a doctor's advice.",
      ar: "عضة حيوان:\n1. اغسل بصابون ومية جارية 5 دقايق.\n2. اضغط لوقف النزيف وغطّي بشاش نضيف.\n3. روح لدكتور في نفس اليوم — العضة ممكن تتلتهب وممكن تحتاج تطعيم كلب.\nمعلومة تثقيفية مش استشارة طبيب." } },
  ];

  function offline(text, lang) {
    const q = (text || "").toLowerCase();
    for (const item of KB) {
      if (item.k.some(w => q.includes(w))) return item.a[lang];
    }
    return lang === "ar"
      ? "مش متأكد إني فهمت. جرّب تكتب بطريقة تانية (مثال: رعاف، جرح في إيدي، حرق، التواء، كسر) — أو شوف صفحات النزيف والجروح والإصابات فوق.\nمعلومة تثقيفية مش استشارة طبيب."
      : "I'm not sure I understood. Try rephrasing (e.g. nosebleed, cut, burn, sprain, fracture) — or see the Bleeding, Wounds and Injuries pages above.\nEducational info, not a doctor's advice.";
  }

  return { getKey, setKey, chat, analyzePhoto, offline };
})();

/* ================= Page wiring ================= */
document.addEventListener("DOMContentLoaded", () => {
  const log = document.getElementById("chat-log");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const mode = document.getElementById("chat-mode");
  const history = [];

  const lang = () => (localStorage.getItem("bwa-lang") || "ar");
  const T = k => I18N[lang()][k] || k;

  function paintMode() {
    mode.textContent = AI.getKey() ? "✨ " + T("assistant.chat.online") : "📦 " + T("assistant.chat.offline");
  }
  paintMode();
  document.addEventListener("bwa-lang", paintMode);

  function addMsg(who, text) {
    const m = document.createElement("div");
    m.className = "msg msg-" + who;
    m.textContent = text;
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
  }
  addMsg("bot", T("assistant.chat.welcome"));
  document.addEventListener("bwa-lang", () => { /* keep history; new replies follow new lang */ });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.value = "";
    addMsg("user", q);
    const typing = document.createElement("div");
    typing.className = "msg msg-bot typing";
    typing.innerHTML = "<i></i><i></i><i></i>";
    log.appendChild(typing);
    log.scrollTop = log.scrollHeight;
    let ans;
    if (AI.getKey()) {
      try {
        ans = await AI.chat(q, history, lang());
        history.push({ role: "user", content: q }, { role: "assistant", content: ans });
      } catch (_) { ans = AI.offline(q, lang()); }
    } else {
      ans = AI.offline(q, lang());
    }
    typing.remove();
    addMsg("bot", ans);
  });

  /* ---------- API key row ---------- */
  const keyIn = document.getElementById("api-key-input");
  const keyBtn = document.getElementById("api-key-save");
  const keyStatus = document.getElementById("api-key-status");
  keyIn.value = AI.getKey();
  keyBtn.addEventListener("click", () => {
    AI.setKey(keyIn.value);
    keyStatus.textContent = AI.getKey() ? T("assistant.key.ok") : T("assistant.key.empty");
    paintMode();
  });

  /* ---------- Photo analysis ---------- */
  const file = document.getElementById("wound-file");
  const preview = document.getElementById("wound-preview");
  const analyzeBtn = document.getElementById("wound-analyze");
  const result = document.getElementById("wound-result");
  let photo = null;

  file.addEventListener("change", () => {
    const f = file.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        // downscale to keep the upload small
        const cv = document.createElement("canvas");
        const s = Math.min(1, 900 / Math.max(img.width, img.height));
        cv.width = img.width * s; cv.height = img.height * s;
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        photo = cv.toDataURL("image/jpeg", 0.75);
        preview.src = photo; preview.hidden = false;
        analyzeBtn.hidden = false; result.hidden = true;
      };
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  });

  analyzeBtn.addEventListener("click", async () => {
    result.hidden = false;
    if (!AI.getKey()) { result.textContent = T("assistant.photo.nokey"); return; }
    result.textContent = T("assistant.photo.working");
    try {
      const r = await AI.analyzePhoto(photo, lang());
      if (!r.is_wound) { result.textContent = T("assistant.notwound"); return; }
      const lines = [r.looks_like || ""];
      if (r.first_aid_steps) lines.push("", ...r.first_aid_steps.map((s, i) => (i + 1) + ". " + s));
      if (r.call_emergency_if && r.call_emergency_if.length) lines.push("", "123 ⚠️", ...r.call_emergency_if.map(s => "• " + s));
      lines.push("", r.note || "");
      result.textContent = lines.join("\n");
    } catch (_) {
      result.textContent = T("assistant.photo.fail");
    }
  });
});
