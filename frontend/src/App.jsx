import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useReducer, useRef, useState } from "react";
import "./App.css";
import { ArrowRight, BookOpen, Bug, ClipboardList, Database, FileText, FlaskConical, LayoutDashboard, Leaf, Mic, Recycle, Search, ShieldCheck, Sprout, UserRound, Wheat } from "lucide-react";
import { mergeOcrSuggestions } from "./ocrForm.js";
import { initialWeatherState, weatherReducer } from "./weatherState.js";

const api = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const cropOptions = ["Rice", "Wheat", "Maize", "Ragi", "Red gram", "Green gram", "Black gram", "Cowpea", "Horse gram", "Groundnut", "Sunflower", "Niger", "Tomato", "Potato", "Brinjal", "Chilli", "Beans", "Onion", "Cotton", "Sugarcane", "Banana", "Mango", "Coconut", "Arecanut"];
const growthStages = ["Sowing", "Seedling", "Vegetative", "Flowering", "Fruiting", "Maturity", "Harvesting"];
const soilTypes = ["Red soil", "Black soil", "Alluvial soil", "Laterite soil", "Sandy soil", "Clay soil", "Loamy soil", "Other / Unknown"];
const emptyForm = { farmer: "", crop: "", otherCrop: "", stage: "", state: "", district: "", village: "", soilType: "", sampleId: "", testDate: "", laboratory: "", symptoms: "", identifiedPestDisease: "", pestIdentificationStatus: "unknown", symptomSeverity: "unknown", symptomDuration: "", ph: "", nitrogen: "", phosphorus: "", potassium: "", organicCarbon: "", electricalConductivity: "", phUnit: "", nitrogenUnit: "", phosphorusUnit: "", potassiumUnit: "", organicCarbonUnit: "", electricalConductivityUnit: "", nutrientUnit: "unknown", nitrogenForm: "unknown", phosphorusForm: "unknown", potassiumForm: "unknown", nitrogenTestMethod: "", phosphorusTestMethod: "", potassiumTestMethod: "" };
const farmerDraftKey = "agricare-farmer-draft-v1";
function readFarmerDraft() {
  try {
    const saved = localStorage.getItem(farmerDraftKey);
    return saved ? { ...emptyForm, ...JSON.parse(saved) } : emptyForm;
  } catch {
    return emptyForm;
  }
}
function saveFarmerDraft(values) {
  try { localStorage.setItem(farmerDraftKey, JSON.stringify(values)); return true; } catch { return false; }
}
function hasFarmerDraft() {
  try { return Boolean(localStorage.getItem(farmerDraftKey)); } catch { return false; }
}
const groundnutClasses = new Set(["healthy", "early_leaf_spot", "late_leaf_spot", "nutrition_deficiency", "rust", "early_rust"]);
function formatConditionName(value) { return value.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" "); }

function Shell({ children }) {
  const navigation = [
    ["/dashboard", "Dashboard", LayoutDashboard],
    ["/soil-analysis", "Soil analysis", FlaskConical],
    ["/reports", "Report history", FileText],
    ["/organic-advisory", "Organic advisory", Leaf],
    ["/safety", "Pesticide safety", ShieldCheck],
    ["/organic", "Organic practices", Recycle],
  ];
  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><Sprout className="brand-icon" size={30} aria-hidden="true"/><div><h2>AgriCare</h2><small>Smart farming advisory</small></div></div>
      <p className="nav-heading">WORKSPACE</p>
      <nav aria-label="Main navigation">{navigation.map(([to, label, Icon]) => <NavLink key={to} to={to}><Icon size={16} strokeWidth={1.8} aria-hidden="true"/><span>{label}</span></NavLink>)}</nav>
      <div className="sidebar-bottom"><Wheat size={23} aria-hidden="true"/><p>Supporting safer and sustainable farming.</p></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div><p className="eyebrow">AGRICULTURAL DECISION SUPPORT</p><h1>Farmer Dashboard</h1></div><div className="profile"><UserRound size={16} aria-hidden="true"/><span>Farmer workspace</span></div></header>
      {children}
      <footer>AgriCare · Educational decision support, not a pesticide or fertilizer prescription.</footer>
    </main>
    <nav className="mobile-nav" aria-label="Mobile navigation">{navigation.map(([to, label, Icon]) => <NavLink key={to} to={to}><Icon size={18} aria-hidden="true"/><span>{label}</span></NavLink>)}</nav>
  </div>;
}
function Dashboard({ reports, storage }) {
  return <>
    <section className="welcome"><div><p className="eyebrow">WELCOME TO AGRICARE</p><h2>Let’s take care of your farm.</h2><p>Tell us what is happening in your field. We’ll help you organise soil, crop-health and sustainable-farming information.</p></div><Leaf size={42} aria-hidden="true"/></section>
    <section className="quick-help" aria-labelledby="quick-help-title">
      <div className="section-heading"><div><p className="eyebrow">HOW CAN WE HELP TODAY?</p><h2 id="quick-help-title">Choose what you need</h2><p className="muted">Start with the issue you are facing. You can add more details at any time.</p></div></div>
      <div className="action-grid">
        <NavLink className="action-card" to="/soil-analysis"><span className="action-icon"><FlaskConical size={21}/></span><strong>Check my soil</strong><p>Enter soil-test values or upload a soil report.</p><span className="action-link">Start soil report <ArrowRight size={15}/></span></NavLink>
        <NavLink className="action-card" to="/soil-analysis#crop-observations"><span className="action-icon"><Bug size={21}/></span><strong>My crop looks unhealthy</strong><p>Describe leaf spots, yellowing, wilting or other symptoms.</p><span className="action-link">Describe the problem <ArrowRight size={15}/></span></NavLink>
        <NavLink className="action-card" to="/safety"><span className="action-icon"><ShieldCheck size={21}/></span><strong>Use pesticides safely</strong><p>Learn label, handling and safety precautions.</p><span className="action-link">View safety guidance <ArrowRight size={15}/></span></NavLink>
        <NavLink className="action-card" to="/organic"><span className="action-icon"><BookOpen size={21}/></span><strong>Explore organic farming</strong><p>Read about sustainable practices and their evidence.</p><span className="action-link">Explore practices <ArrowRight size={15}/></span></NavLink>
      </div>
    </section>
    <section className="stats"><Card Icon={ClipboardList} label="Soil reports saved" value={reports.length}/><Card Icon={Database} label="Data storage" value={storage === "mongodb" ? "MongoDB" : "Local demo"}/><Card Icon={Sprout} label="Latest crop" value={reports[0]?.crop || "Not entered"}/></section>
    <section className="dashboard-bottom">
      <div className="panel"><p className="eyebrow">YOUR FARM RECORDS</p><h2>Keep your field notes together</h2><p className="muted">Save soil reports with your crop stage, farm location and observed symptoms. Your report history helps you revisit earlier observations.</p><NavLink className="button-link" to="/reports">View my reports <ArrowRight size={15}/></NavLink></div>
      <div className="panel farmer-tips"><p className="eyebrow">BEFORE YOU START</p><h2>Helpful tips</h2><details><summary>What if I do not know my soil values?</summary><p>You can upload a lab report for text extraction, or ask your local soil-testing laboratory for a report. Enter only values you can confirm.</p></details><details><summary>What should I do if I see leaf damage?</summary><p>Describe what you can observe, when it started and how much of the crop is affected. A symptom or photo alone does not confirm a pest or disease.</p></details><details><summary>Will AgriCare always recommend a pesticide?</summary><p>No. It may explain non-chemical precautions or state that evidence is insufficient. Always follow current local guidance and the registered product label.</p></details></div>
    </section>
  </>;
}
function Card({ Icon, label, value }) { return <div className="stat-card"><span><Icon size={21} strokeWidth={1.8} aria-hidden="true"/></span><p>{label}</p><h3>{value}</h3></div>; }
function SoilAnalysis({ reload }) {
  const [form, setForm] = useState(readFarmerDraft), [advisory, setAdvisory] = useState(null), [error, setError] = useState(""), [loading, setLoading] = useState(false);
  const [draftSaved, setDraftSaved] = useState(hasFarmerDraft);
  const [voiceStatus, setVoiceStatus] = useState("");
  const [listening, setListening] = useState(false);
  const [crops, setCrops] = useState(cropOptions), [ocr, setOcr] = useState({ checked: false, available: false });
  const [weather, dispatchWeather] = useReducer(weatherReducer, initialWeatherState);
  const [selectedLocationId, setSelectedLocationId] = useState(""), [weatherRetry, setWeatherRetry] = useState(0);
  const [file, setFile] = useState(null), [cropImage, setCropImage] = useState(null), [cropImageUrl, setCropImageUrl] = useState("");
  const [imagePrediction, setImagePrediction] = useState(null), [analyzingImage, setAnalyzingImage] = useState(false), [imageAnalysisError, setImageAnalysisError] = useState(""), [predictionReviewStatus, setPredictionReviewStatus] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0), [extracting, setExtracting] = useState(false), [reportSource, setReportSource] = useState("manual"), [extractStatus, setExtractStatus] = useState(""), [ocrResult, setOcrResult] = useState(null);
  const [ocrPopulated, setOcrPopulated] = useState({}), [editedFields, setEditedFields] = useState({});
  const formRef = useRef(form), manualEditsRef = useRef(Object.fromEntries(Object.entries(form).filter(([, value]) => value !== "" && value !== "unknown").map(([key]) => [key, true]))), ocrPopulatedRef = useRef({}), recognitionRef = useRef(null), imageAnalysisControllerRef = useRef(null);
  useEffect(() => {
    fetch(`${api}/ocr/status`).then((response) => response.json()).then((data) => setOcr({ checked: true, ...data })).catch(() => setOcr({ checked: true, available: false, reason: "OCR service could not be reached." }));
    fetch(`${api}/knowledge/crops`).then((response) => response.json()).then((data) => {
      if (Array.isArray(data.crops)) setCrops([...new Set([...cropOptions, ...data.crops.map((item) => item.name)])]);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (!form.state.trim() || !form.district.trim()) {
      dispatchWeather({ type: "idle" });
      return undefined;
    }
    dispatchWeather({ type: "loading" });
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`${api}/weather`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            state: form.state.trim(),
            district: form.district.trim(),
            village: form.village.trim(),
            ...(selectedLocationId ? { candidateId: selectedLocationId } : {}),
          }),
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Weather could not be loaded. Check the location and retry.");
        if (result.status === "selection_required") {
          dispatchWeather({ type: "selection_required", candidates: result.candidates });
        } else {
          dispatchWeather({ type: "success", data: result });
        }
      } catch (reason) {
        if (reason.name !== "AbortError") dispatchWeather({ type: "error", error: reason.message || "Weather could not be loaded. Please retry." });
      }
    }, 700);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [form.state, form.district, form.village, selectedLocationId, weatherRetry]);
  useEffect(() => () => { if (cropImageUrl) URL.revokeObjectURL(cropImageUrl); }, [cropImageUrl]);
  useEffect(() => () => { recognitionRef.current?.abort(); imageAnalysisControllerRef.current?.abort(); }, []);
  useEffect(() => {
    if (!window.location.hash) return;
    const target = window.location.hash.slice(1);
    const timer = window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    return () => window.clearTimeout(timer);
  }, []);
  function updateField(name, value) {
    const next = { ...formRef.current, [name]: value, ...(name === "crop" ? { otherCrop: "", stage: "" } : {}) };
    formRef.current = next;
    setForm(next);
    setDraftSaved(saveFarmerDraft(next));
    if (["state", "district", "village"].includes(name)) setSelectedLocationId("");
    if (name === "crop") {
      imageAnalysisControllerRef.current?.abort();
      imageAnalysisControllerRef.current = null;
      setAnalyzingImage(false);
      setImagePrediction(null);
      setImageAnalysisError("");
      setPredictionReviewStatus("");
    }
    manualEditsRef.current = { ...manualEditsRef.current, [name]: true };
    setEditedFields((old) => ({ ...old, [name]: true }));
    setError("");
  }
  function change(event) {
    const { name, value } = event.target;
    updateField(name, value);
  }
  function addSymptom(description) {
    const current = formRef.current.symptoms.trim();
    if (current.toLowerCase().includes(description.toLowerCase())) return;
    updateField("symptoms", current ? `${current}; ${description}` : description);
  }
  function startVoiceNote() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceStatus("Voice typing is not available in this browser. You can type the observation instead.");
      return;
    }
    try {
      recognitionRef.current?.abort();
      const recognition = new SpeechRecognition();
      recognition.lang = "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => { setListening(true); setVoiceStatus("Listening… describe what you can see in the crop."); };
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          const current = formRef.current.symptoms.trim();
          updateField("symptoms", current ? `${current}. ${transcript}` : transcript);
          setVoiceStatus("Voice note added. Please review the text before saving.");
        }
      };
      recognition.onerror = (event) => setVoiceStatus(event.error === "not-allowed" ? "Microphone permission was denied. You can type the observation instead." : "Voice typing stopped. You can continue by typing.");
      recognition.onend = () => setListening(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setVoiceStatus("Could not start voice typing. Please type the observation instead.");
    }
  }
  function stopVoiceNote() {
    recognitionRef.current?.stop();
    setListening(false);
  }
  function clearDraft() {
    if (!window.confirm("Clear the saved farmer form from this browser? This will also clear the current form fields.")) return;
    recognitionRef.current?.abort();
    setListening(false);
    setVoiceStatus("");
    setAdvisory(null);
    imageAnalysisControllerRef.current?.abort();
    imageAnalysisControllerRef.current = null;
    setAnalyzingImage(false);
    setImagePrediction(null);
    setImageAnalysisError("");
    setPredictionReviewStatus("");
    try { localStorage.removeItem(farmerDraftKey); } catch { /* Ignore unavailable browser storage. */ }
    formRef.current = { ...emptyForm };
    manualEditsRef.current = {};
    ocrPopulatedRef.current = {};
    setForm(formRef.current);
    setDraftSaved(false);
    setOcrPopulated({});
    setEditedFields({});
    setOcrResult(null);
    setFile(null);
    setCropImage(null);
    setCropImageUrl("");
    setReportSource("manual");
    setExtractStatus("");
    setError("");
  }
  function acceptCropImage(event) {
    const selected = event.target.files?.[0] || null;
    if (selected && (!["image/jpeg", "image/png"].includes(selected.type) || selected.size > 5 * 1024 * 1024)) {
      imageAnalysisControllerRef.current?.abort();
      imageAnalysisControllerRef.current = null;
      setAnalyzingImage(false);
      setCropImage(null);
      setCropImageUrl("");
      setImagePrediction(null);
      setImageAnalysisError("");
      setPredictionReviewStatus("");
      setError("Choose a JPG or PNG crop image no larger than 5 MB.");
      event.target.value = "";
      return;
    }
    setCropImage(selected);
    setCropImageUrl(selected ? URL.createObjectURL(selected) : "");
    imageAnalysisControllerRef.current?.abort();
    imageAnalysisControllerRef.current = null;
    setAnalyzingImage(false);
    setImagePrediction(null);
    setImageAnalysisError("");
    setPredictionReviewStatus("");
    setError("");
  }
  async function analyzeImage() {
    if (!cropImage) {
      setImageAnalysisError("Choose a crop image before analyzing.");
      return;
    }
    if (selectedCrop.trim().toLowerCase() !== "groundnut") {
      setImageAnalysisError("Image analysis is currently available for Groundnut only.");
      return;
    }
    setAnalyzingImage(true);
    setImageAnalysisError("");
    setPredictionReviewStatus("");
    imageAnalysisControllerRef.current?.abort();
    const controller = new AbortController();
    imageAnalysisControllerRef.current = controller;
    try {
      const body = new FormData();
      body.append("image", cropImage);
      const response = await fetch(`${api}/groundnut/predict`, { method: "POST", body, signal: controller.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.detail || "Groundnut image analysis failed.");
      if (!result || typeof result !== "object" || !groundnutClasses.has(result.predicted_class) || !Number.isFinite(result.confidence) || result.confidence < 0 || result.confidence > 1 || !["model_prediction", "uncertain"].includes(result.prediction_status)) {
        throw new Error("The model service returned an invalid prediction response.");
      }
      setImagePrediction(result);
    } catch (reason) {
      if (reason.name !== "AbortError") setImageAnalysisError(reason.message || "Image analysis is unavailable. Try again later.");
    } finally {
      if (imageAnalysisControllerRef.current === controller) {
        imageAnalysisControllerRef.current = null;
        setAnalyzingImage(false);
      }
    }
  }
  function useReviewedPrediction() {
    if (!imagePrediction) return;
    updateField("identifiedPestDisease", formatConditionName(imagePrediction.predicted_class));
    updateField("pestIdentificationStatus", "suspected");
    setPredictionReviewStatus("Added as a suspected identification. Review it against your observations; symptoms were not changed.");
  }
  function extract() {
    if (!file) return setError("Choose a PDF, JPG, or PNG report first.");
    setError(""); setExtracting(true); setUploadProgress(0); setExtractStatus("");
    const body = new FormData(); body.append("report", file);
    const request = new XMLHttpRequest(); request.open("POST", `${api}/ocr/extract`);
    request.upload.onprogress = (event) => { if (event.lengthComputable) setUploadProgress(Math.round((event.loaded / event.total) * 100)); };
    request.onload = () => {
      let data; try { data = JSON.parse(request.responseText); } catch { data = {}; }
      setExtracting(false);
      if (request.status < 200 || request.status >= 300) { setError(data.error || "Report extraction failed."); return; }
      const metadata = data.metadataValues || {};
      const extracted = { ...(data.values || {}), farmer: metadata.farmer, sampleId: metadata.sampleId, testDate: metadata.testDate, laboratory: metadata.laboratory };
      const ocrStage = growthStages.find((stage) => stage.toLowerCase() === metadata.growthStage?.toLowerCase());
      if (ocrStage) extracted.stage = ocrStage;
      const ocrCrop = metadata.crop;
      if (ocrCrop) {
        const cropMatch = crops.find((name) => name.toLowerCase() === ocrCrop.toLowerCase());
        extracted.crop = cropMatch ? cropMatch : "Other";
        if (!cropMatch) extracted.otherCrop = ocrCrop;
      }
      for (const [key, measurement] of Object.entries(data.measurements || {})) extracted[`${key}Unit`] = measurement.unit || "";
      const merged = mergeOcrSuggestions(formRef.current, extracted, manualEditsRef.current, ocrPopulatedRef.current);
      formRef.current = merged.values;
      ocrPopulatedRef.current = merged.extracted;
      setForm(merged.values);
      setDraftSaved(saveFarmerDraft(merged.values));
      setOcrPopulated(merged.extracted);
      setOcrResult(data); setReportSource("ocr"); setExtractStatus(data.status === "values_found" ? "Text extracted. Review and edit each value before saving." : "No soil values were identified. All measurement fields remain blank for manual entry.");
    };
    request.onerror = () => { setExtracting(false); setError("Upload failed. Check the backend connection and try again."); };
    request.send(body);
  }
  async function submit(e) {
    e.preventDefault(); setError("");
    const crop = form.crop === "Other" ? form.otherCrop.trim() : form.crop;
    const keys = ["ph", "nitrogen", "phosphorus", "potassium", "organicCarbon", "electricalConductivity"];
    const present = keys.filter((key) => form[key] !== "");
    const invalid = present.some((key) => !Number.isFinite(Number(form[key])) || Number(form[key]) < 0) || (form.ph !== "" && Number(form.ph) > 14);
    if (!form.farmer.trim() || !crop || !form.stage || !form.state.trim() || !form.district.trim() || !form.soilType || !form.nutrientUnit) { setError("Complete the farmer, crop, state, district, soil type, growth stage, and nutrient-unit fields."); return; }
    if (invalid) { setError("Check soil test values: pH must be 0–14 and nutrient values must be zero or greater."); return; }
    if (!present.length) { setError("Enter at least one soil test value. Leave unavailable values blank."); return; }
    setLoading(true);
    try {
      const values = Object.fromEntries(keys.map((key) => [key, form[key] === "" ? null : Number(form[key])]));
      const measurementUnits = Object.fromEntries(keys.map((key) => {
        const printedUnit = form[`${key}Unit`]?.trim();
        const unit = ["nitrogen", "phosphorus", "potassium"].includes(key) ? printedUnit || form.nutrientUnit : printedUnit;
        return [key, form[key] === "" ? null : unit || "unknown"];
      }));
      const report = { ...form, crop, location: [form.village, form.district, form.state].filter(Boolean).join(", "), ...values, measurementUnits, measurementMetadata: ocrResult?.measurements || {}, metadataEvidence: ocrResult?.metadata || {}, weather: weather.status === "success" ? weather.data : null, source: reportSource };
      const body = new FormData();
      body.append("report", JSON.stringify(report));
      if (cropImage) body.append("cropImage", cropImage);
      const response = await fetch(`${api}/advisory`, { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save farmer information.");
      setAdvisory({ ...data.analysis, storage: data.storage });
      setExtractStatus("Farmer information saved successfully.");
      reload();
    } catch (err) { setError(err.message || "The report service is unavailable."); } finally { setLoading(false); }
  }
  const measurementFields = [["ph", "Soil pH"], ["nitrogen", "Nitrogen (N)"], ["phosphorus", "Phosphorus (P)"], ["potassium", "Potassium (K)"]];
  const stageOptions = !form.crop || form.crop === "Other" || form.crop === "Tomato" || form.crop === "Cotton" || form.crop === "Groundnut" ? growthStages : growthStages.filter((stage) => stage !== "Fruiting");
  const selectedCrop = form.crop === "Other" ? form.otherCrop.trim() : form.crop;
  const requiredDetails = [form.farmer.trim(), selectedCrop, form.stage, form.soilType, form.state.trim(), form.district.trim()];
  const hasSoilValue = [form.ph, form.nitrogen, form.phosphorus, form.potassium, form.organicCarbon, form.electricalConductivity].some((value) => value !== "");
  const progressCount = requiredDetails.filter(Boolean).length + (hasSoilValue ? 1 : 0);
  const progressPercent = Math.round((progressCount / 7) * 100);
  return <section className="content-grid"><div className="panel farmer-form">
    <p className="eyebrow">FARMER INFORMATION</p><h2>Personalized advisory details</h2>
    <p className="muted">Answer a few questions about your farm. You can skip optional details and return to this form later.</p>
    <div className="form-progress">
      <div className="progress-copy"><div><strong>Your report progress</strong><small>{progressCount} of 7 key details added</small></div><strong>{progressPercent}%</strong></div>
      <div className="progress-track" role="progressbar" aria-label="Farmer report completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progressPercent}><span style={{ width: `${progressPercent}%` }}/></div>
      <div className="form-shortcuts"><a href="#farmer-crop">1. Crop</a><a href="#farm-location">2. Location</a><a href="#soil-test">3. Soil test</a><a href="#crop-observations">4. Crop health</a></div>
      <p className="field-hint">{draftSaved ? "Your form draft is saved in this browser." : "Your form stays on this page; browser draft storage may be unavailable."} Uploaded files and photos are not saved in the draft. Avoid saving personal farm details on a shared device. <button type="button" className="text-button" onClick={clearDraft}>Clear draft</button></p>
    </div>
    <div className="upload-box"><h3>Soil report (optional)</h3><p>PDF, JPG or PNG · maximum 10 MB. OCR suggestions are highlighted for review before saving.</p>
      {ocr.available ? <><input aria-label="Soil report file" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => { setFile(event.target.files?.[0] || null); setError(""); }}/><button type="button" className="secondary-button" disabled={extracting || !file} onClick={extract}>{extracting ? `Extracting ${uploadProgress}%` : "Read soil report"}</button>{extracting && <progress value={uploadProgress} max="100" aria-label="Upload progress"/>}</> : <p className="alert unavailable">OCR unavailable{ocr.reason ? `: ${ocr.reason}` : ocr.missing ? `: install ${ocr.missing}.` : ocr.checked ? ": start the Python OCR service." : " while checking service status…"}</p>}
      {extractStatus && <p className="alert success" role="status">{extractStatus}</p>}
    </div>
    {ocrResult && <div className="ocr-review"><strong>OCR review</strong><p>Highlighted fields were extracted. Review and correct each value before saving. Your edits are preserved if another report is read.</p>
      {Object.entries(ocrResult.metadata || {}).map(([key, item]) => <p key={key}>{item.label}: {item.value ? "extracted" : item.ambiguous ? "ambiguous — check manually" : "not found"}</p>)}
      {ocrResult.warnings?.map((warning) => <p key={warning}>Note: {warning}</p>)}
      <details><summary>View extracted text</summary><pre>{ocrResult.rawText}</pre></details>
    </div>}
    {error && <p className="alert error" role="alert">{error}</p>}
    <form onSubmit={submit}>
      <fieldset id="farmer-crop"><legend>1 · Farmer and crop</legend>
        <div className="form-row"><label>Farmer name <span aria-hidden="true">*</span><input name="farmer" autoComplete="name" required maxLength="100" value={form.farmer} onChange={change}/></label>
          <label>Crop <span aria-hidden="true">*</span><select name="crop" required value={form.crop} onChange={change}><option value="">Choose crop…</option>{crops.map((crop) => <option key={crop}>{crop}</option>)}<option value="Other">Other crop</option></select></label></div>
        {form.crop === "Other" && <label>Crop name <span aria-hidden="true">*</span><input name="otherCrop" required maxLength="60" value={form.otherCrop} onChange={change} placeholder="Enter crop name"/></label>}
        <div className="form-row"><label>Growth stage <span aria-hidden="true">*</span><select name="stage" required value={form.stage} onChange={change}><option value="">Choose growth stage…</option>{stageOptions.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
          <label>Soil type <span aria-hidden="true">*</span><select name="soilType" required value={form.soilType} onChange={change}><option value="">Choose soil type…</option>{soilTypes.map((soil) => <option key={soil}>{soil}</option>)}</select></label></div>
      </fieldset>
      <fieldset id="farm-location"><legend>2 · Farm location</legend>
        <div className="form-row"><label>State <span aria-hidden="true">*</span><input name="state" required maxLength="100" autoComplete="address-level1" value={form.state} onChange={change}/></label>
          <label>District <span aria-hidden="true">*</span><input name="district" required maxLength="100" autoComplete="address-level2" value={form.district} onChange={change}/></label></div>
        <label>Village (optional)<input name="village" maxLength="100" autoComplete="address-level3" value={form.village} onChange={change}/></label>
      </fieldset>
      <WeatherPanel weather={weather} onSelect={(candidateId) => setSelectedLocationId(candidateId)} onRetry={() => setWeatherRetry((value) => value + 1)}/>
      <fieldset id="soil-test"><legend>3 · Soil test values</legend><p className="field-hint">Enter values exactly as shown in the lab report. Blank values remain unrecorded.</p>
        <div className="measurement-grid">{measurementFields.map(([name, label]) => {
          const extracted = ocrPopulated[name];
          return <div className={`measurement-input ${extracted ? "ocr-value" : ""}`} key={name}>
            <label>{label}<input type="number" min="0" max={name === "ph" ? "14" : undefined} step="any" name={name} value={form[name]} onChange={change} placeholder="Optional"/></label>
            {extracted && <small className="extracted-tag">{editedFields[name] ? "Edited by you" : "Extracted from report · please review"}</small>}
            {["nitrogen", "phosphorus", "potassium"].includes(name) && form[`${name}Unit`] && <small>Report unit: {form[`${name}Unit`]}</small>}
          </div>;
        })}</div>
        <label>N, P and K measurement unit <span aria-hidden="true">*</span><select name="nutrientUnit" required value={form.nutrientUnit} onChange={change}><option value="unknown">Unknown / not specified</option><option value="mg/kg">mg/kg</option><option value="kg/ha">kg/ha</option></select></label>
        <p className="field-hint">Units are never inferred. Choose “Unknown” when the report does not specify a unit; extracted printed units are retained separately.</p>
        <div className="form-row three">
          <label>Nitrogen form<select name="nitrogenForm" value={form.nitrogenForm} onChange={change}><option value="unknown">Unknown</option><option value="N">N</option><option value="NO3-N">NO3-N</option><option value="NH4-N">NH4-N</option><option value="Total N">Total N</option></select></label>
          <label>Phosphorus form<select name="phosphorusForm" value={form.phosphorusForm} onChange={change}><option value="unknown">Unknown</option><option value="P">Elemental P</option><option value="P2O5">P2O5</option></select></label>
          <label>Potassium form<select name="potassiumForm" value={form.potassiumForm} onChange={change}><option value="unknown">Unknown</option><option value="K">Elemental K</option><option value="K2O">K2O</option></select></label>
        </div>
        <p className="field-hint">Report these forms only when stated on the lab report. P and P2O5, and K and K2O, are not treated as interchangeable.</p>
        <div className="form-row three">
          <label>N test method<input name="nitrogenTestMethod" maxLength="120" value={form.nitrogenTestMethod} onChange={change} placeholder="If reported"/></label>
          <label>P test method<input name="phosphorusTestMethod" maxLength="120" value={form.phosphorusTestMethod} onChange={change} placeholder="If reported"/></label>
          <label>K test method<input name="potassiumTestMethod" maxLength="120" value={form.potassiumTestMethod} onChange={change} placeholder="If reported"/></label>
        </div>
        <p className="field-hint">Enter each laboratory method only when specified. Different nutrients may use different methods.</p>
        <div className="form-row"><label>Soil sample ID (optional)<input name="sampleId" maxLength="100" value={form.sampleId} onChange={change}/></label><label>Test date (optional)<input name="testDate" maxLength="40" value={form.testDate} onChange={change}/></label></div>
        <label>Laboratory name (optional)<input name="laboratory" maxLength="120" value={form.laboratory} onChange={change}/></label>
      </fieldset>
      <fieldset id="crop-observations"><legend>4 · What are you seeing in your crop?</legend>
        <p className="field-hint">Choose any descriptions that match what you see, or write your own. These are observations, not a confirmed diagnosis.</p>
        <div className="symptom-tools">
          <div className="symptom-chip-row" aria-label="Common crop symptoms">{["Yellow leaves", "Brown or black spots", "Holes in leaves", "Wilting", "White powder on leaves", "Stunted growth", "Fruit damage"].map((symptom) => <button type="button" className="symptom-chip" key={symptom} onClick={() => addSymptom(symptom)}>{symptom} <span>+</span></button>)}</div>
          <label>Describe what you see<textarea name="symptoms" rows="4" maxLength="2000" value={form.symptoms} onChange={change} placeholder="For example: yellow patches started on lower leaves about four days ago"/></label>
          <div className="voice-row"><button type="button" className="secondary-button voice-button" onClick={listening ? stopVoiceNote : startVoiceNote}><Mic size={15}/> {listening ? "Stop voice typing" : "Describe by voice (English)"}</button><small>Voice typing needs microphone permission and a supported browser.</small></div>
          {voiceStatus && <p className="field-hint" role="status">{voiceStatus}</p>}
        </div>
        <div className="form-row"><label>Pest or disease name (if known)<input name="identifiedPestDisease" maxLength="160" value={form.identifiedPestDisease} onChange={change} placeholder="Optional"/></label>
          <label>Identification status<select name="pestIdentificationStatus" value={form.pestIdentificationStatus} onChange={change}><option value="unknown">Not sure / not identified</option><option value="suspected">Suspected, not confirmed</option><option value="farmer_identified">Identified by farmer or adviser</option></select></label></div>
        <div className="form-row"><label>Symptom severity<select name="symptomSeverity" value={form.symptomSeverity} onChange={change}><option value="unknown">Not sure / not recorded</option><option value="mild">Mild</option><option value="moderate">Moderate</option><option value="severe">Severe</option></select></label>
          <label>How long have symptoms been present?<input name="symptomDuration" maxLength="80" value={form.symptomDuration} onChange={change} placeholder="e.g. 3 days, if known"/></label></div>
        <label>Crop image (optional, JPG/PNG up to 5 MB)<input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={acceptCropImage}/></label>
        {cropImageUrl && <div className="crop-image-preview"><img src={cropImageUrl} alt="Selected crop for later review"/><button className="secondary-button" type="button" onClick={() => { setCropImage(null); setCropImageUrl(""); imageAnalysisControllerRef.current?.abort(); imageAnalysisControllerRef.current = null; setAnalyzingImage(false); setImagePrediction(null); setImageAnalysisError(""); setPredictionReviewStatus(""); }}>Remove image</button></div>}
        <div className="groundnut-analysis">
          <button type="button" className="secondary-button" disabled={!cropImage || analyzingImage || selectedCrop.trim().toLowerCase() !== "groundnut"} onClick={analyzeImage}>{analyzingImage ? "Analyzing image…" : "Analyze Image"}</button>
          {selectedCrop.trim().toLowerCase() !== "groundnut" && <p className="field-hint">The image model supports Groundnut only. Choose Groundnut to analyze a leaf photo.</p>}
          {imageAnalysisError && <p className="alert unavailable" role="alert">{imageAnalysisError}</p>}
          {imagePrediction && <div className={`groundnut-prediction ${imagePrediction.prediction_status === "uncertain" ? "uncertain" : ""}`} role={imagePrediction.prediction_status === "uncertain" ? "alert" : "status"}>
            <p className="eyebrow">{imagePrediction.prediction_status === "uncertain" ? "UNCERTAIN MODEL RESULT" : "MODEL SUGGESTION — REVIEW BEFORE USE"}</p>
            <p><strong>Predicted condition:</strong> {formatConditionName(imagePrediction.predicted_class)}</p>
            <p><strong>Confidence:</strong> {Math.round(imagePrediction.confidence * 100)}%</p>
            <p>{imagePrediction.message}</p>
            <p className="field-hint">This result does not diagnose the crop or prescribe pesticides. Compare it with your observations and seek local expert advice.</p>
            <button type="button" className="secondary-button" onClick={useReviewedPrediction}>Use as suspected condition</button>
            {predictionReviewStatus && <p className="field-hint" role="status">{predictionReviewStatus}</p>}
          </div>}
        </div>
        <p className="field-hint">Your photo is also attached to the farmer report for reference. Image analysis is an optional Groundnut-only suggestion, not a confirmed diagnosis. The prediction changes no symptom fields and is used in the report only if you explicitly add it as a suspected identification.</p>
      </fieldset>
      <button disabled={loading}>{loading ? "Saving farmer information…" : "Save farmer information →"}</button>
    </form>
  </div><Advisory advisory={advisory}/></section>;
}
function weatherValue(value, unit, digits = 0) {
  return value === null || value === undefined ? "Unavailable" : `${Number(value).toFixed(digits)}${unit}`;
}
function weatherTime(value, options, timezone) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(undefined, { ...options, ...(timezone ? { timeZone: timezone } : {}) });
}
function WeatherPanel({ weather, onSelect, onRetry }) {
  const data = weather.data;
  return <section className="weather-panel" aria-live="polite">
    <div className="weather-heading"><div><p className="eyebrow">LOCAL WEATHER</p><h3>Weather at your farm location</h3></div>
      {weather.status === "error" && <button className="secondary-button" type="button" onClick={onRetry}>Retry weather lookup</button>}
    </div>
    <p className="field-hint">Weather information only. Forecasts can change and are not pesticide application advice.</p>
    {weather.status === "idle" && <p className="weather-message">Enter a state and district to find weather for your area.</p>}
    {weather.status === "loading" && <p className="weather-message" role="status"><span className="weather-spinner" aria-hidden="true"/>Finding a matching location and loading weather…</p>}
    {weather.status === "error" && <p className="alert error" role="alert">{weather.error} Check the state, district and village spelling, then retry.</p>}
    {weather.status === "selection_required" && <div className="weather-matches">
      <p className="alert unavailable">More than one location matches. Select your village or district before weather is loaded.</p>
      {weather.candidates.map((candidate) => <button className="location-choice" type="button" key={candidate.candidateId} onClick={() => onSelect(candidate.candidateId)}>
        <strong>{candidate.name}</strong><span>{[candidate.district, candidate.state, candidate.country].filter(Boolean).join(", ")}</span>
        {(!candidate.districtVerified || !candidate.stateVerified) && <small>One or more administrative areas could not be verified by the provider; confirm this is your location.</small>}
      </button>)}
    </div>}
    {data && weather.status === "success" && <>
      <div className="weather-location"><strong>{data.resolvedLocation.name}</strong>
        <span>{data.resolvedLocation.precision === "village" ? "Village-level match" : "District-level match"} · {[data.resolvedLocation.district, data.resolvedLocation.state, data.resolvedLocation.country].filter(Boolean).join(", ")}</span>
        {(!data.resolvedLocation.districtVerified || !data.resolvedLocation.stateVerified) && <small>Open-Meteo could not verify every administrative area; please confirm this location is correct.</small>}
        <span>Coordinates: {data.coordinates.latitude.toFixed(4)}, {data.coordinates.longitude.toFixed(4)} · {data.timezone}</span>
        <small>Updated {weatherTime(data.retrievedAt, { dateStyle: "medium", timeStyle: "short" })}</small>
      </div>
      <div className="weather-current">
        <div><span>Current temperature</span><strong>{weatherValue(data.current.temperature_2m, " °C", 1)}</strong><small>{data.current.condition}</small></div>
        <div><span>Humidity</span><strong>{weatherValue(data.current.relative_humidity_2m, "%")}</strong></div>
        <div><span>Precipitation</span><strong>{weatherValue(data.current.precipitation, " mm", 1)}</strong></div>
        <div><span>Wind speed</span><strong>{weatherValue(data.current.wind_speed_10m, " km/h", 1)}</strong></div>
        <div><span>Feels like</span><strong>{weatherValue(data.current.apparent_temperature, " °C", 1)}</strong></div>
      </div>
      <h4>Next 48 hours</h4>
      <div className="weather-table-wrap"><table className="weather-table"><thead><tr><th>Time</th><th>Temp.</th><th>Humidity</th><th>Rain chance</th><th>Precip.</th><th>Wind</th><th>Gust</th><th>Condition</th></tr></thead>
        <tbody>{data.hourly.map((hour) => <tr key={hour.time}><td>{weatherTime(hour.time, { weekday: "short", hour: "numeric" }, data.timezone)}</td><td>{weatherValue(hour.temperature_2m, "°C")}</td><td>{weatherValue(hour.relative_humidity_2m, "%")}</td><td>{weatherValue(hour.precipitation_probability, "%")}</td><td>{weatherValue(hour.precipitation, " mm", 1)}</td><td>{weatherValue(hour.wind_speed_10m, " km/h")}</td><td>{weatherValue(hour.wind_gusts_10m, " km/h")}</td><td>{weatherDescriptions[hour.weather_code] || "Condition unavailable"}</td></tr>)}</tbody>
      </table></div>
      <h4>Seven-day forecast</h4>
      <div className="weather-table-wrap"><table className="weather-table"><thead><tr><th>Date</th><th>Condition</th><th>Max.</th><th>Min.</th><th>Precip.</th><th>Rain chance</th><th>Max. wind</th><th>Max. gust</th></tr></thead>
        <tbody>{data.daily.map((day) => <tr key={day.time}><td>{weatherTime(day.time, { weekday: "short", month: "short", day: "numeric" }, data.timezone)}</td><td>{day.condition}</td><td>{weatherValue(day.temperature_2m_max, "°C")}</td><td>{weatherValue(day.temperature_2m_min, "°C")}</td><td>{weatherValue(day.precipitation_sum, " mm", 1)}</td><td>{weatherValue(day.precipitation_probability_max, "%")}</td><td>{weatherValue(day.wind_speed_10m_max, " km/h")}</td><td>{weatherValue(day.wind_gusts_10m_max, " km/h")}</td></tr>)}</tbody>
      </table></div>
      <p className="weather-attribution">Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>. Forecasts are estimates and may change.</p>
    </>}
  </section>;
}
const weatherDescriptions = { 0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Heavy freezing rain", 71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow", 77: "Snow grains", 80: "Rain showers", 81: "Rain showers", 82: "Heavy rain showers", 85: "Snow showers", 86: "Heavy snow showers", 95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail" };
function SourceReferences({ sources, ids }) {
  const selected = sources.filter((source) => ids.includes(source.id));
  if (!selected.length) return null;
  return <ul className="source-list">{selected.map((source) => <li key={source.id}>
    <a href={source.url} target="_blank" rel="noreferrer">{source.organization}. {source.title} ({source.year}).</a>
    <span>{source.section}</span>
  </li>)}</ul>;
}
function AdvisoryReport({ advisory }) {
  const sources = advisory.sources || [];
  return <div className="advisory-report">
    <h3>Overall soil assessment</h3>
    <p>{advisory.summary}</p>
    <h3>Soil pH</h3>
    <p><strong>{advisory.soilAssessment.phStatus}</strong> · {advisory.soilAssessment.phInterpretation}</p>
    <p>{advisory.soilAssessment.cropSpecificContext}</p>
    <SourceReferences sources={sources} ids={["fao-plant-nutrition-2006"]}/>
    <h3>NPK assessment</h3>
    <p>Nutrient values are not rated as deficient, adequate or excessive without a verified method-specific local interpretation.</p>
    <SourceReferences sources={sources} ids={["fao-plant-nutrition-2006", "icar-iiss-about"]}/>
    <div className="weather-table-wrap"><table className="weather-table nutrient-table"><thead><tr><th>Nutrient</th><th>Lab value</th><th>Form</th><th>Assessment</th></tr></thead>
      <tbody>{advisory.nutrientAssessment.map((item) => <tr key={item.nutrient}><th scope="row">{item.nutrient}</th><td>{item.value === null ? "Not provided" : `${item.value} ${item.unit || ""}`}</td><td>{item.form}</td><td>{item.interpretation}</td></tr>)}</tbody>
    </table></div>
    <h3>Nutrient concerns</h3><ul>{advisory.nutrientConcerns.map((concern) => <li key={concern}>{concern}</li>)}</ul>
    <h3>Soil-improvement practices</h3>
    <ul>{advisory.soilImprovementSuggestions.map((item) => <li key={item.text}>{item.text}<SourceReferences sources={sources} ids={item.sourceIds}/></li>)}</ul>
    <h3>Organic alternatives</h3>
    <ul>{advisory.organicAlternatives.map((item) => <li key={item.name}><strong>{item.name}:</strong> {item.guidance}<SourceReferences sources={sources} ids={item.sourceIds}/></li>)}</ul>
    <h3>Crop-stage guidance</h3>
    <p className="alert unavailable">{advisory.cropStageGuidance.message}</p>
    <SourceReferences sources={sources} ids={advisory.cropStageGuidance.sourceIds}/>
    <h3>Weather observations</h3>
    {advisory.weatherContext.status === "available" ? <WeatherAdvisory weather={advisory.weatherContext}/> : <p className="alert unavailable">{advisory.weatherContext.message}</p>}
    {advisory.organicAdvisory && <OrganicFarmingAdvisory advisory={advisory.organicAdvisory}/>}
    {advisory.pestManagement && <PestManagementReport advisory={advisory.pestManagement}/>}
    <ul className="advisory-limitations">{advisory.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
    <h3>Evidence and source limitations</h3>
    <ul className="source-list">{sources.map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.organization}. {source.title} ({source.year}).</a><span>{source.section}</span></li>)}</ul>
    <p className="disclaimer">{advisory.warning}</p>
  </div>;
}
function OrganicFarmingAdvisory({ advisory }) {
  const sources = advisory.sources || [];
  const weather = advisory.weatherContext;
  const cropGuidance = advisory.cropPracticeGuidance;
  const next24 = weather.status === "context_only" ? weather.hourly.slice(0, 24) : [];
  const rainValues = next24.map((item) => item.precipitation);
  const rain24 = next24.length === 24 && rainValues.every(Number.isFinite)
    ? rainValues.reduce((sum, value) => sum + value, 0)
    : null;
  const forecastRange = (key, unit, digits = 0) => {
    const values = next24.map((item) => item[key]).filter(Number.isFinite);
    return values.length ? `${Math.min(...values).toFixed(digits)}–${Math.max(...values).toFixed(digits)}${unit}` : "Unavailable";
  };
  const rainChanceValues = next24.map((item) => item.precipitation_probability).filter(Number.isFinite);
  return <section className="organic-advisory" aria-labelledby="organic-advisory-title">
    <p className="eyebrow">PERSONALIZED FROM THIS FARMER REPORT</p>
    <h3 id="organic-advisory-title">Organic farming advisory</h3>
    <p className="organic-profile">{advisory.soilCondition.summary}</p>
    <p>{advisory.soilCondition.interpretation}</p>
    <p><strong>Soil-test values:</strong> {advisory.soilCondition.nutrientSummary.join(" · ")}</p>
    <p>{advisory.soilCondition.organicCarbonSummary}</p>
    <div className="organic-recommendations">
      {advisory.recommendations.map((item) => <article key={item.id}>
        <p className="eyebrow">PROFILE-BASED NEXT STEP · {item.category.replaceAll("_", " ")}</p>
        <h4>{item.title}</h4>
        <p><strong>What to do:</strong> {item.action}</p>
        <p><strong>Why this fits your report:</strong> {item.why}</p>
        <p className="field-hint">{item.evidenceType}. Not verified for this exact crop, region or stage.</p>
        {item.evidence?.map((evidence) => {
          const source = sources.find((candidate) => candidate.id === evidence.sourceId);
          return source ? <div className="organic-evidence" key={evidence.sourceId}>
            <SourceReferences sources={[source]} ids={[source.id]}/>
            <small>Supports: {evidence.recommendationSupported}</small>
          </div> : null;
        })}
      </article>)}
    </div>
    <h4>Crop- and soil-management practices</h4>
    <p className="alert unavailable">{advisory.organicSoilManagement.message}</p>
    <details className="organic-not-selected">
      <summary>Why other organic inputs or practices were not recommended</summary>
      <ul>{advisory.organicSoilManagement.practiceOptionsNotSelected.map((item) => <li key={item.name}><strong>{item.name}:</strong> {item.reason}</li>)}</ul>
      <SourceReferences sources={sources} ids={advisory.organicSoilManagement.sourceIds}/>
    </details>
    {cropGuidance && <section className="crop-practice-guidance">
      <h4>Crop-specific organic practices</h4>
      {cropGuidance.recommendations.length ? <>
        <p className="alert unavailable">{cropGuidance.message}</p>
        <p><strong>Profile inputs used:</strong> {cropGuidance.personalization.inputsUsed.join(", ") || "none"}</p>
        <p><strong>Not used because the source does not establish them:</strong> {cropGuidance.personalization.inputsNotUsed.join("; ")}.</p>
        <div className="organic-recommendations">
          {cropGuidance.recommendations.map((practice) => <article key={practice.id}>
            <p className="eyebrow">LEVEL {practice.evidenceLevel} · SOURCE-VERIFIED CROP PRACTICE</p>
            <h5>{practice.title}</h5>
            <p><strong>Source-reported practice:</strong> {practice.action}</p>
            {practice.reportedOutcome && <p><strong>Reported research outcome:</strong> {practice.reportedOutcome}</p>}
            <p><strong>Why shown:</strong> {practice.whySelected}</p>
            {practice.stage && <p><strong>Stage note:</strong> {practice.stageMatch ? `The source names ${practice.stage}, matching this report.` : `The source names ${practice.stage}; this report is at ${advisory.profile.stage}. The source timing is not a match for the current stage.`}</p>}
            <p className="field-hint">{practice.applicabilityLimit}</p>
            <SourceReferences sources={sources} ids={[practice.sourceId]}/>
            <small>{practice.sourceSection}; technology year {practice.technologyYear}.</small>
          </article>)}
        </div>
      </> : <>
        <p className="alert unavailable">{cropGuidance.message}</p>
        {cropGuidance.sourceLeads?.map((lead) => <div key={`${lead.sourceId}-${lead.section}`} className="organic-evidence">
          <SourceReferences sources={sources} ids={[lead.sourceId]}/>
          <small>{lead.section}. {lead.note}</small>
        </div>)}
      </>}
    </section>}
    <h4>Crop-stage guidance</h4>
    <p className={advisory.cropStageGuidance.status === "source_timing_available" ? "alert success" : "alert unavailable"}>{advisory.cropStageGuidance.message}</p>
    <h4>Organic pest and disease management</h4>
    <p className={advisory.pestManagement.status === "localized_guidance_unavailable" ? "alert unavailable" : ""}>{advisory.pestManagement.message}</p>
    <SourceReferences sources={sources} ids={advisory.pestManagement.sourceIds}/>
    <h4>Weather context</h4>
    {weather.status === "context_only" ? <>
      <p>{weather.location.name} ({weather.location.precision}-level), {weather.location.district}, {weather.location.state} · updated {weatherTime(weather.retrievedAt, { dateStyle: "medium", timeStyle: "short" }, weather.timezone)}.</p>
      <div className="weather-current">
        <div><span>Temperature</span><strong>{weatherValue(weather.current.temperature_2m, " °C", 1)}</strong><small>{weather.current.condition}</small></div>
        <div><span>Humidity</span><strong>{weatherValue(weather.current.relative_humidity_2m, "%")}</strong></div>
        <div><span>Rainfall, next 24h</span><strong>{rain24 === null ? "Unavailable" : `${rain24.toFixed(1)} mm forecast`}</strong></div>
        <div><span>Wind speed</span><strong>{weatherValue(weather.current.wind_speed_10m, " km/h", 1)}</strong></div>
        <div><span>Next 24h temperature range</span><strong>{forecastRange("temperature_2m", " °C", 1)}</strong></div>
        <div><span>Next 24h humidity range</span><strong>{forecastRange("relative_humidity_2m", "%")}</strong></div>
        <div><span>Next 24h wind range</span><strong>{forecastRange("wind_speed_10m", " km/h", 1)}</strong></div>
        <div><span>Next 24h rain chance (maximum)</span><strong>{rainChanceValues.length ? `${Math.max(...rainChanceValues)}%` : "Unavailable"}</strong></div>
      </div>
      <p className="weather-attribution">{weather.message} {weather.attribution} (<a href={weather.sourceUrl} target="_blank" rel="noreferrer">provider details</a>).</p>
    </> : <p className="alert unavailable">{weather.message}</p>}
    <h4>Organic certification is separate</h4>
    <p>{advisory.certification.message}</p>
    <SourceReferences sources={sources} ids={advisory.certification.sourceIds}/>
    <details><summary>Evidence and limitations</summary>
      <ul className="advisory-limitations">{advisory.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
      <ul className="source-list">{sources.map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.organization}. {source.title} ({source.year}).</a><span>{source.section}. {source.scope}</span></li>)}</ul>
    </details>
  </section>;
}
function OrganicAdvisoryPage({ reports }) {
  const report = reports.find((item) => item.advisory?.organicAdvisory);
  return <section className="panel organic-advisory-page">
    <p className="eyebrow">SAVED FARMER PROFILE</p><h2>Personalized organic farming advisory</h2>
    <p className="muted">Recommendations are generated by the backend from a saved crop, location, growth stage and soil report. This page does not certify organic status or provide unsupported input rates.</p>
    {report?.advisory?.organicAdvisory
      ? <><p className="alert success">Latest saved profile: {report.crop} · {report.stage} · {report.district}, {report.state}</p><OrganicFarmingAdvisory advisory={report.advisory.organicAdvisory}/></>
      : <div className="empty-state"><Leaf size={27} aria-hidden="true"/><h3>{reports.length ? "No profile-based organic advisory in saved reports yet" : "No saved farmer report yet"}</h3><p>Enter a crop and available soil-test results to create a profile-based organic advisory.</p><NavLink className="button-link" to="/soil-analysis">Create farmer report →</NavLink></div>}
  </section>;
}
function PestManagementReport({ advisory }) {
  const sources = advisory.sources || [];
  return <section className="pest-management" aria-labelledby="pest-advisory-heading">
    <h3 id="pest-advisory-heading">Pest management and IPM</h3>
    <p>{advisory.identification.message}</p>
    <p><strong>Identification confidence:</strong> {advisory.identification.confidence?.explanation || "No validated confidence score is available."}</p>
    <p><strong>Farmer observations:</strong> {advisory.identification.symptoms || "No symptoms recorded"} · Severity: {advisory.identification.severity} · Duration: {advisory.identification.duration || "not recorded"}</p>
    <p className="field-hint">{advisory.identification.photo}</p>
    <p className="field-hint"><strong>How this report is personalized:</strong> {advisory.personalization?.explanation || "Crop, location, stage, symptoms and weather are context only unless an exact, current source record supports their use."}</p>
    <h4>Non-chemical next steps</h4>
    <ul>{advisory.nonChemicalActions.map((action) => <li key={action.title}><strong>{action.title}:</strong> {action.guidance}<SourceReferences sources={sources} ids={action.sourceIds}/></li>)}</ul>
    <h4>Verified non-chemical and biological controls</h4>
    <p className={advisory.nonChemicalCoverage?.status === "verified_records_available" ? "" : "alert unavailable"}>
      {advisory.nonChemicalCoverage?.message || "No verified crop-target control records are loaded."}
    </p>
    <h4>Economic threshold</h4>
    <p className="alert unavailable">{advisory.economicThreshold.message}</p>
    <h4>Verified crop and pest evidence</h4>
    <p>{advisory.cropPestEvidence?.message || "No exact source-verified crop and pest match is loaded."}</p>
    {advisory.cropPestEvidence?.approvedUseIndexMatches?.length > 0 && <ul>
      {advisory.cropPestEvidence.approvedUseIndexMatches.map((match) => <li key={match.id}>
        {match.crop} · {match.targets.join(", ")} — official approved-use index entry only; full product label and safety instructions are not verified.
        <p>{match.whyRelevant}</p>
        <SourceReferences sources={sources} ids={[match.sourceId]}/>
      </li>)}
    </ul>}
    <p className="field-hint">Indexed approved-use entries: {advisory.knowledgeCoverage?.approvedUseIndexCombinationCount ?? 0} ({advisory.knowledgeCoverage?.approvedUseIndexFreshness || "freshness unavailable"}); complete label-verified recommendations: {advisory.knowledgeCoverage?.verifiedRecommendationCombinationCount ?? 0}; crop-specific non-chemical records: {advisory.knowledgeCoverage?.verifiedNonChemicalManagementCount ?? 0}. An index entry is not a treatment instruction.</p>
    <h4>Verified pesticide options</h4>
    {advisory.chemicalOptions.length
      ? advisory.chemicalOptions.map((option) => <article className="chemical-option" key={`${option.crop}-${option.target}-${option.activeIngredient}`}><h5>{option.activeIngredient} ({option.formulation})</h5><p>{option.crop} · {option.target}</p>{option.whyRelevant && <p>{option.whyRelevant}</p>}<dl><dt>Approved dosage</dt><dd>{option.dosage}</dd><dt>Method / dilution</dt><dd>{option.applicationMethod} · {option.waterDilution}</dd><dt>Pre-harvest / re-entry</dt><dd>{option.preHarvestInterval} · {option.reEntryInterval}</dd><dt>Protective equipment</dt><dd>{option.protectiveEquipment}</dd><dt>Safety</dt><dd>{option.safetyPrecautions}</dd></dl><p>{option.sourceOrganization}. {option.labelTitle} ({option.labelYear}), {option.labelSection} ({option.labelReference}). <a href={option.labelUrl} target="_blank" rel="noreferrer">View label</a></p></article>)
      : <p className="alert unavailable">{advisory.chemicalMessage}</p>}
    <p>{advisory.weatherContext.status === "available" ? `Weather context for ${advisory.weatherContext.location.name}: ${advisory.weatherContext.current.condition}, ${weatherValue(advisory.weatherContext.current.temperature_2m, " °C", 1)}. ` : "Weather context is unavailable. "}
      Weather is informational only and does not determine pest occurrence or pesticide application.</p>
    <h4>Authorities and limitations</h4>
    <SourceReferences sources={sources} ids={sources.map((source) => source.id)}/>
    <ul className="advisory-limitations">{advisory.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}</ul>
    <p className="disclaimer">{advisory.warning}</p>
  </section>;
}
function WeatherAdvisory({ weather }) {
  const current = weather.current;
  return <>
    <p>{weather.location.name} ({weather.location.precision}-level), {weather.location.district}, {weather.location.state} · {weather.timezone} · updated {weatherTime(weather.retrievedAt, { dateStyle: "medium", timeStyle: "short" })}</p>
    <div className="weather-current">
      <div><span>Temperature</span><strong>{weatherValue(current.temperature_2m, " °C", 1)}</strong><small>{current.condition}</small></div>
      <div><span>Humidity</span><strong>{weatherValue(current.relative_humidity_2m, "%")}</strong></div>
      <div><span>Precipitation</span><strong>{weatherValue(current.precipitation, " mm", 1)}</strong></div>
      <div><span>Wind speed</span><strong>{weatherValue(current.wind_speed_10m, " km/h", 1)}</strong></div>
    </div>
    <details><summary>View seven-day weather forecast</summary><div className="weather-table-wrap"><table className="weather-table"><thead><tr><th>Date</th><th>Condition</th><th>Max.</th><th>Min.</th><th>Precipitation</th><th>Rain chance</th></tr></thead>
      <tbody>{weather.daily.map((day) => <tr key={day.time}><td>{weatherTime(day.time, { weekday: "short", month: "short", day: "numeric" }, weather.timezone)}</td><td>{day.condition || weatherDescriptions[day.weather_code] || "Unavailable"}</td><td>{weatherValue(day.temperature_2m_max, " °C")}</td><td>{weatherValue(day.temperature_2m_min, " °C")}</td><td>{weatherValue(day.precipitation_sum, " mm", 1)}</td><td>{weatherValue(day.precipitation_probability_max, "%")}</td></tr>)}</tbody>
    </table></div></details>
    <p className="weather-attribution">{weather.attribution} (<a href={weather.sourceUrl} target="_blank" rel="noreferrer">provider details</a>). Forecasts are estimates and may change; weather alone does not determine pest occurrence or treatment.</p>
  </>;
}
function Advisory({ advisory }) { return <div className={`panel result ${!advisory ? "empty-state" : ""}`}>{!advisory ? <><Wheat size={28} aria-hidden="true"/><h3>No soil report yet</h3><p>Submit your crop and available soil-test results to create a source-linked report.</p></> : <><p className="eyebrow">ANALYSIS OUTPUT</p><h2>Soil advisory</h2><p className="alert success">Saved in {advisory.storage === "mongodb" ? "MongoDB" : "temporary local development storage"}.</p><AdvisoryReport advisory={advisory}/></>}</div>; }
function Reports({ reports, storage }) {
  const [search, setSearch] = useState("");
  const [cropFilter, setCropFilter] = useState("all");
  const cropNames = [...new Set(reports.map((report) => report.crop).filter(Boolean))].sort();
  const filteredReports = reports.filter((report) => {
    const haystack = [report.crop, report.farmer, report.stage, report.location, report.village, report.district].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(search.trim().toLowerCase()) && (cropFilter === "all" || report.crop === cropFilter);
  });
  return <section className="panel">
    <p className="eyebrow">SAVED ANALYSES</p><h2>Report history</h2>
    <p className="muted">Storage: {storage === "mongodb" ? "MongoDB Atlas" : "in-memory local development fallback — entries clear on API restart."}</p>
    {reports.length > 0 && <div className="report-filters">
      <label className="search-field"><Search size={17} aria-hidden="true"/><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by farmer, crop or location" aria-label="Search reports"/></label>
      <label className="crop-filter">Crop<select value={cropFilter} onChange={(event) => setCropFilter(event.target.value)}><option value="all">All crops</option>{cropNames.map((crop) => <option key={crop}>{crop}</option>)}</select></label>
    </div>}
    {reports.length ? filteredReports.length ? <><p className="result-count">Showing {filteredReports.length} of {reports.length} reports</p><div className="report-list">{filteredReports.map((r) => <article key={r._id}><strong>{r.crop} · {r.stage}</strong><span>{r.farmer} · pH {r.ph ?? "not recorded"} · {new Date(r.createdAt).toLocaleDateString()}</span><small>{r.phStatus}</small><details><summary>View saved soil advisory</summary>{r.advisory?.soilAssessment ? <AdvisoryReport advisory={r.advisory}/> : <p>Detailed evidence-based advisory is not available for this older report.</p>}</details></article>)}</div></> : <div className="empty-state compact-empty"><Search size={24}/><h3>No matching reports</h3><p>Try another farmer name, crop or location, or choose “All crops”.</p><button className="secondary-button" type="button" onClick={() => { setSearch(""); setCropFilter("all"); }}>Clear filters</button></div> : <div className="empty-state"><ClipboardList size={27} aria-hidden="true"/><h3>No saved reports</h3><p>Submitted reports appear here.</p><NavLink className="button-link" to="/soil-analysis">Create your first report</NavLink></div>}
  </section>;
}

function Knowledge({ organic }) {
  const [knowledge, setKnowledge] = useState({});
  const endpoint = organic ? "organic" : "pesticide-safety";
  const items = organic ? knowledge.practices || [] : knowledge.items || [];
  useEffect(() => {
    fetch(`${api}/knowledge/${endpoint}`)
      .then((response) => response.json())
      .then(setKnowledge)
      .catch(() => setKnowledge({}));
  }, [endpoint]);
  return <section className="panel">
    <p className="eyebrow">VERIFIED EDUCATIONAL GUIDANCE</p>
    <h2>{organic ? "Organic farming awareness" : "Pesticide safety awareness"}</h2>
    <p className="muted">Always follow local regulations and the product label. This interface does not provide product dosage recommendations.</p>
    <div className="knowledge-grid">{items.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.summary || item.detail}</p>{item.source && <small>Reference: {item.source}</small>}</article>)}</div>
    {organic && knowledge.coverage && <>
      <h3>Crop-specific evidence coverage</h3>
      <p className="muted">{knowledge.coverage.totalCrops} crops in the catalog · Level A: {knowledge.coverage.levelARecords} · Level B: {knowledge.coverage.levelBRecords} · Level C general-education records: {knowledge.coverage.levelCGeneralEducationRecords} · crops awaiting verified recommendations: {knowledge.coverage.cropsAwaitingRecommendations}. {knowledge.coverage.note}</p>
      {knowledge.cropGroups.map((group) => <section key={group.category}>
        <h4>{group.category}</h4>
        <div className="knowledge-grid">{group.crops.map((crop) => <article key={crop.crop}>
          <h5>{crop.crop}</h5>
          <p>{crop.evidenceLevel ? `Level ${crop.evidenceLevel}: crop-specific source practice text is available; local soil/region applicability may still be unverified.` : crop.status === "source_lead_only" ? "Source lead identified; practice details are not available, so no recommendation is made." : "No crop-specific organic practice recommendation has been verified."}</p>
          {!crop.evidenceLevel && <small>{crop.missingEvidence}</small>}
        </article>)}</div>
      </section>)}
      {knowledge.education?.map((record) => <article className="panel" key={record.id}>
        <p className="eyebrow">LEVEL {record.evidenceLevel} · GENERAL EDUCATION ONLY</p>
        <h4>{record.title}</h4>
        <p>{record.summary}</p>
        <SourceReferences sources={knowledge.sources || []} ids={record.sourceIds}/>
      </article>)}
      <details><summary>Knowledge-base sources</summary><ul className="source-list">{(knowledge.sources || []).map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.organization}. {source.title} ({source.year}).</a><span>{source.section}. {source.scope}</span></li>)}</ul></details>
    </>}
    {!items.length && !knowledge.coverage && <p className="alert error">Knowledge service unavailable. Start the backend to load this material.</p>}
  </section>;
}
export default function App() { const [reports, setReports] = useState([]), [storage, setStorage] = useState("memory"); const reload = () => fetch(`${api}/reports`).then((r) => r.json()).then((d) => { setReports(d.reports || []); setStorage(d.storage || "memory"); }).catch(() => {}); useEffect(() => { reload(); }, []); return <Shell><Routes><Route path="/dashboard" element={<Dashboard reports={reports} storage={storage}/>}/><Route path="/soil-analysis" element={<SoilAnalysis reload={reload}/>}/><Route path="/reports" element={<Reports reports={reports} storage={storage}/>}/><Route path="/organic-advisory" element={<OrganicAdvisoryPage reports={reports}/>}/><Route path="/safety" element={<Knowledge/>}/><Route path="/organic" element={<Knowledge organic/>}/><Route path="*" element={<Navigate to="/dashboard" replace/>}/></Routes></Shell>; }
