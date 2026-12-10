(function(root) {
  "use strict";
  let config, owner = "", cache = new Map(), pending = new Map(), activeModal = null;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const label = (status, record) => status === "released" && record?.clinicRecordId ? "Completed (clinic only)" : ({draft:"In progress", awaiting_review:"Awaiting clinical review", released:"Completed · Sent to patient"})[status] || "In progress";
  const date = value => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat("en-PH", {dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Manila"}).format(new Date(value)) : "Not recorded";
  const files = record => Object.values(record.attachments || {});
  const RESULT_MIME_BY_EXTENSION = Object.freeze({".pdf":"application/pdf", ".jpg":"image/jpeg", ".jpeg":"image/jpeg", ".png":"image/png", ".txt":"text/plain", ".csv":"text/csv", ".doc":"application/msword", ".xls":"application/vnd.ms-excel", ".ppt":"application/vnd.ms-powerpoint", ".docx":"application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".xlsx":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".pptx":"application/vnd.openxmlformats-officedocument.presentationml.presentation"});
  const RESULT_FILE_MIMES = new Set(Object.values(RESULT_MIME_BY_EXTENSION));
  const isResultImage = mime => mime === "image/jpeg" || mime === "image/png";
  const resultFileMime = file => {
    const name = String(file?.name || "").toLowerCase(), dot = name.lastIndexOf(".");
    return dot >= 0 ? RESULT_MIME_BY_EXTENSION[name.slice(dot)] || "" : "";
  };
  function resultFileAction(mime) {
    if (mime === "application/pdf") return "View PDF";
    if (isResultImage(mime)) return "View Image";
    if (["text/plain", "text/csv"].includes(mime)) return "View Text";
    return "Download File";
  }
  const services = record => AlphaClinical.services(record);
  const identity = patient => patient.userId ? {userId:patient.userId} : {clinicRecordId:patient.clinicRecordId};
  const patientKey = patient => patient.userId ? "u:"+patient.userId : "c:"+patient.clinicRecordId;
  function context() {
    const session = config.session(), next = session ? session.uid+":"+session.generation : "";
    if (owner !== next) { clearModalFilePreviews(activeModal); owner = next; cache.clear(); pending.clear(); activeModal = null; }
    if (activeModal && !document.querySelector(".clinical-record-modal")) { clearModalFilePreviews(activeModal); activeModal = null; }
    return session;
  }
  function currentScope(current) {
    return Boolean(context() && activeModal === current && current.owner === owner && config.isSelected(current.patient.id));
  }
  function load(patient, force = false, background = false) {
    const session = context(), id = patientKey(patient), scope = owner;
    if (!session) return Promise.resolve();
    if (pending.has(id)) return pending.get(id).promise;
    if (!force && cache.has(id)) return Promise.resolve();
    const operation = {}; pending.set(id, operation);
    const finishLoading = background ? null : root.AlphaDesktopLoading?.beginWorkspaceLoad(session.generation);
    operation.promise = (async () => {
      try {
        const response = await config.api.clinicalRecords(session.token, identity(patient));
        if (context() && owner === scope && pending.get(id) === operation) cache.set(id, {...response, loadedAt:Date.now()});
      } catch (error) {
        if (context() && owner === scope && pending.get(id) === operation) cache.set(id, {error:error.message || "Medical records could not be opened."});
      } finally {
        finishLoading?.();
        if (context() && owner === scope && pending.get(id) === operation) {
          pending.delete(id);
          if (config.isHistoryActive() && !document.querySelector(".clinical-record-modal")) config.invalidate(patient.id);
        }
      }
    })();
    return operation.promise;
  }
  function serviceNames(record) {
    return services(record).map(service => '<span class="clinical-service-chip">'+esc(service.name)+'</span>').join("");
  }
  function render(patient) {
    context(); const entry = cache.get(patientKey(patient));
    const heading = '<section class="clinical-history" aria-label="Patient Visit History">';
    if (!entry) { void load(patient); return heading+'<article class="card clinical-empty" data-desktop-spinner role="status">Loading medical records…</article></section>'; }
    if (entry.error) return heading+'<article class="card clinical-empty"><p>'+esc(entry.error)+'</p><button class="btn btn-secondary" data-clinical-retry>Retry</button></article></section>';
    return heading+(entry.records.length ? entry.records.map(record =>
      '<article class="card clinical-history-card"><div><h3>'+esc(record.serviceName)+'</h3><p>'+esc(date(record.visitAt))+'</p><small class="clinical-record-kind">'+services(record).length+' service'+(services(record).length===1?'':'s')+' · '+files(record).length+' result file'+(files(record).length===1?'':'s')+'</small><span class="clinical-status">'+label(record.status,record)+'</span></div><button class="btn btn-sm" data-clinical-open="'+esc(record.id)+'">'+(record.status==="released"?"View Record":"Continue Record")+'</button></article>').join("") :
      '<article class="card clinical-empty">No medical visits recorded. Select Services to start a visit.</article>')+'</section>';
  }
  function modalError(message, stale = false) {
    const element = document.querySelector("[data-clinical-error]");
    if (!element) return;
    element.textContent = message; element.hidden = false; element.focus();
    if (stale) {
      const reload = document.createElement("button"); reload.type = "button"; reload.className = "btn btn-secondary";
      reload.dataset.clinicalReload = ""; reload.textContent = "Reload latest (discard unsaved changes)";
      element.append(document.createElement("br"), reload);
    }
  }
  function serviceChoices(catalog, selected = []) {
    return '<div class="clinical-service-options" id="clinicalService">'+catalog.map(service =>
      '<label class="clinical-service-choice"><input type="checkbox" name="serviceIds" value="'+esc(service.id)+'" '+(selected.includes(service.id)?'checked':'')+'><span><strong>'+esc(service.name)+'</strong>'+(service.department?'<small>'+esc(service.department)+'</small>':'')+'</span></label>').join("")+'</div>';
  }
  function serviceContent(patient, entry, loading, selected = []) {
    const catalog = entry?.services || [], error = entry?.error;
    const count = catalog.filter(service => selected.includes(service.id)).length;
    return {
      body:'<form id="clinicalServiceForm"><div class="clinical-patient-box"><span>Patient</span><strong>'+esc(patient.name)+'</strong><small>'+esc(patient.id)+'</small></div><fieldset class="clinical-fieldset"><legend>Clinic Services</legend><p class="clinical-field-hint">Choose one or more services for this visit. You can add or remove services before the record is sent.</p>'+(!loading&&!error?serviceChoices(catalog,selected):'<div class="clinical-service-options" aria-hidden="true"></div>')+'</fieldset><p class="clinical-service-count" data-clinical-count role="status">'+count+' service'+(count===1?'':'s')+' selected</p><p class="clinical-service-loading" role="status" '+(loading?'data-desktop-spinner':'hidden')+'>'+(loading?'Loading clinic services…':'')+'</p><p class="clinical-error" data-clinical-error role="alert" tabindex="-1" '+(error?'':'hidden')+'>'+esc(error||'')+'</p>'+(error?'<button type="button" class="btn btn-secondary" data-clinical-service-retry>Retry</button>':!loading&&!catalog.length?'<p>No active clinic services are configured.</p>':'')+'</form>',
      footer:'<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" type="submit" form="clinicalServiceForm" '+(loading||error||!catalog.length?'disabled':'')+'>Continue</button>'
    };
  }
  async function refreshServices(current) {
    current.loading = true; await load(current.patient, true);
    if (!currentScope(current) || !current.element?.isConnected) return;
    const entry = cache.get(patientKey(current.patient));
    current.loading = false; current.error = Boolean(!entry || entry.error);
    const content = serviceContent(current.patient, entry || {error:"Services could not be opened."}, false, current.preview ? services(current.preview.record).map(service=>service.id) : []);
    current.element.querySelector(".modal-body").innerHTML = content.body;
    current.element.querySelector(".modal-footer").innerHTML = content.footer;
    current.element.setAttribute("aria-busy","false");
    current.element.querySelector('input[name="serviceIds"], [data-clinical-service-retry]')?.focus({preventScroll:true});
  }
  function openAction(patient, preview = null) {
    if (!context() || !patient || (!patient.userId && !patient.clinicRecordId)) return;
    if (activeModal?.type === "create" && patientKey(activeModal.patient) === patientKey(patient) && activeModal.element?.isConnected) return;
    const current = {type:"create",patient,id:preview?.record.id || "visit_"+crypto.randomUUID(),owner,loading:true,error:false,preview,dirty:preview?.dirty || false};
    clearModalFilePreviews(activeModal);
    config.showModal({title:"Select Services",className:"clinical-record-modal clinical-service-modal",...serviceContent(patient,null,true)});
    activeModal = current; current.element = document.querySelector(".clinical-service-modal");
    current.element?.setAttribute("aria-busy","true"); void refreshServices(current);
  }
  function attachmentRows(record, editable) {
    return '<div class="clinical-attachment-list" data-clinical-saved-files>'+files(record).map(file => '<div class="clinical-attachment-row" data-clinical-file-row="'+esc(file.id)+'"><div><strong>'+esc(file.name)+'</strong><small>'+esc(services(record).find(service=>service.id===file.serviceId)?.name || "Visit result")+' &middot; '+Math.max(1,Math.ceil(file.size/1024))+' KB</small></div><div class="actions"><button type="button" class="btn btn-secondary btn-sm" data-clinical-file-open="'+esc(file.id)+'">'+resultFileAction(file.mime)+'</button>'+(editable?'<button type="button" class="btn btn-secondary btn-sm" data-clinical-file-remove="'+esc(file.id)+'">Remove</button>':'')+'</div></div>').join("")+'</div>';
  }
  function recordFooter(record, initial, canRelease, patient) {
    const reviewAction = record.status === "awaiting_review"
      ? canRelease ? '<button class="btn" data-clinical-release>'+(patient.userId?'Complete &amp; Send to Patient':'Complete Record')+'</button>' : ''
      : '<button class="btn" type="submit" form="clinicalRecordForm" value="awaiting_review">Finish &amp; Request Review</button>';
    return (initial?'<button class="clinic-back-button btn btn-secondary" data-clinical-back-services>Back</button>':'<button class="btn btn-secondary" data-close-modal>Close</button>')+
      '<button class="btn '+(initial?'':'btn-secondary')+'" type="submit" form="clinicalRecordForm" value="draft">'+(initial?'Save':'Save Draft')+'</button>'+
      (initial?'':reviewAction+'<button class="btn btn-secondary" data-clinical-delete>Delete Record</button>');
  }
  function openRecord(patient, id, initial = false, provisional = null) {
    context(); const entry = cache.get(patientKey(patient)), record = provisional || entry?.records?.find(row => row.id === id);
    if (!record) return;
    clearModalFilePreviews(activeModal);
    const released = record.status === "released", notesEnabled = AlphaClinical.documentationMode(record) !== "vitals_only";
    activeModal = {type:"record",patient,record,owner,initial,unsaved:!!provisional,pendingFiles:[],removedFiles:new Set(),dirty:false};
    const heading = '<div class="clinical-record-heading"><div><h3>'+esc(record.serviceName)+'</h3><p>'+esc(patient.name)+' · '+esc(date(record.visitAt))+'</p></div><span class="clinical-status">'+label(record.status,record)+'</span></div>';
    if (released) {
      const measurements = Object.entries(AlphaClinical.vitals).filter(([field]) => record.vitals?.[field]);
      config.showModal({title:"Medical Record",className:"clinical-record-modal",wide:true,
        body:'<article data-clinical-result class="clinical-result-summary">'+heading+'<section><h4>Services Provided</h4><div class="clinical-service-chips">'+serviceNames(record)+'</div></section>'+
          (measurements.length?'<section><h4>Vital Signs</h4><dl class="clinical-result-vitals">'+measurements.map(([field,title])=>'<div><dt>'+title+'</dt><dd>'+esc(record.vitals[field])+'</dd></div>').join("")+'</dl></section>':'')+
          Object.entries(AlphaClinical.notes).filter(([field])=>record.notes?.[field]).map(([field,title])=>'<section><h4>'+title+'</h4><p>'+esc(record.notes[field])+'</p></section>').join("")+
          '<section><h4>Result Files</h4>'+attachmentRows(record,false)+(files(record).length?'':'<p>No result files were attached.</p>')+'<div data-clinical-file-preview></div></section><p class="clinical-error" data-clinical-error role="alert" tabindex="-1" hidden></p><section><p>'+(patient.userId?'Sent ':'Finalized ')+esc(date(record.releasedAt))+'</p><p>Reviewed by '+esc(record.reviewerName)+'</p><p>Read-only. The original medical form is unchanged.</p></section></article>',
        footer:'<button class="btn btn-secondary" data-close-modal>Close</button>'});
      return;
    }
    const input = (field,title) => '<div class="account-floating-field clinical-field"><input id="clinical-'+field+'" name="vital_'+field+'" value="'+esc(record.vitals?.[field]||"")+'" placeholder=" " maxlength="120" autocomplete="off" inputmode="'+(field==='bloodPressure'?'text':'decimal')+'"><label for="clinical-'+field+'">'+esc(title)+'</label></div>';
    const source = record.vitalsSource;
    const sourceTitle = source?.examinationType === "mape" ? "MEDICAL & PHYSICAL EXAMINATION" : "STUDENT MEDICAL & PHYSICAL EXAMINATION";
    const sourceNote = source ? '<p class="clinical-vitals-source" role="note">Copied from '+esc(sourceTitle)+' · '+esc(source.recordId)+' · '+esc(date(source.recordedAt))+'. These are previous form measurements. Verify or update them for this visit. Changes here do not change the original form.</p>' :
      '<p class="clinical-field-hint">Enter available measurements for this visit. Changes here do not change the original medical form.</p>';
    const copy = !source && Object.keys(entry.formVitals?.vitals||{}).length ? '<button type="button" class="btn btn-secondary btn-sm" data-clinical-copy-vitals>Use Saved Form Vital Signs</button><p class="clinical-field-hint" data-clinical-copy-note></p>' : '';
    const catalog = [...new Map([...(entry.services||[]),...services(record)].map(service=>[service.id,service])).values()];
    const noteFields = '<fieldset class="clinical-fieldset" data-clinical-notes '+(!notesEnabled?'hidden':'')+'><legend>Clinical Notes <span class="clinical-optional">Optional</span></legend><div class="clinical-notes">'+Object.entries(AlphaClinical.notes).map(([field,title])=>'<div class="account-floating-field clinical-field"><textarea id="clinical-'+field+'" name="note_'+field+'" rows="3" maxlength="6000" placeholder=" ">'+esc(record.notes?.[field]||"")+'</textarea><label for="clinical-'+field+'">'+esc(title)+' <span class="clinical-optional">(optional)</span></label></div>').join("")+'</div></fieldset>';
    const details = '<fieldset class="clinical-fieldset"><legend>Services for This Visit</legend><p class="clinical-field-hint">Select additional services or uncheck a service to remove it. At least one service is required.</p>'+serviceChoices(catalog,services(record).map(service=>service.id))+'</fieldset>'+noteFields+
      '<fieldset class="clinical-fieldset"><legend>Result Files <span class="clinical-optional">Optional</span></legend><p class="clinical-field-hint">Selected images appear below. You can also preview PDFs and text here. Download Office files to open them in their app. Save Draft to upload selected files. Limit: 2 MB per file, 8 files and 8 MB per visit.</p>'+
      '<label for="clinicalAttachmentService">Service for Attachment</label><select id="clinicalAttachmentService">'+services(record).map(service=>'<option value="'+esc(service.id)+'">'+esc(service.name)+'</option>').join("")+'</select>'+
      '<label class="clinical-file-picker" for="clinicalAttachmentFile">Choose Result Files<input type="file" id="clinicalAttachmentFile" data-clinical-file accept="'+Object.keys(RESULT_MIME_BY_EXTENSION).join(",")+'" multiple></label>'+
      '<div class="clinical-attachment-list" data-clinical-pending-files></div>'+attachmentRows(record,true)+'<div data-clinical-file-preview></div></fieldset>';
    config.showModal({title:initial?"Record Vital Signs":"Visit Record",className:"clinical-record-modal"+(initial?" clinical-vitals-modal":""),wide:!initial,
      body:'<form id="clinicalRecordForm">'+heading+(initial?'<div class="clinical-service-chips">'+serviceNames(record)+'</div>':details)+
        '<fieldset class="clinical-fieldset"><legend>Vital Signs</legend>'+sourceNote+copy+'<div class="clinical-vitals">'+Object.entries(AlphaClinical.vitals).map(([field,title])=>input(field,title)).join("")+'</div></fieldset>'+
        '<p class="clinical-field-hint">'+(initial?'Save keeps this visit In progress. Add results and submit for clinical review when ready.':'Only reviewed records are sent to the patient. Saving changes does not complete or send this visit.')+'</p>'+
        '<p class="clinical-error" data-clinical-error role="alert" tabindex="-1" hidden></p></form>',
      footer:recordFooter(record,initial,entry.canRelease,patient)});
  }
  function backToServices(current) {
    if (current.type !== "record" || !current.initial || !currentScope(current) || current.busy) return;
    const form = document.querySelector("#clinicalRecordForm");
    if (!form) return;
    const patch = patchFor(current,form);
    openAction(current.patient,{record:{...current.record,vitals:patch.vitals},unsaved:current.unsaved,dirty:current.dirty});
  }
  function copyFormVitals() {
    context(); const current = activeModal;
    if (!current || current.type !== "record" || !currentScope(current) || current.busy || current.record.status === "released") return;
    const saved = cache.get(patientKey(current.patient))?.formVitals; if (!saved?.vitals) return;
    let copied = 0;
    for (const field of Object.keys(AlphaClinical.vitals)) {
      const input = document.getElementById("clinical-"+field), value = saved.vitals[field];
      if (input && !input.value.trim() && typeof value === "string" && value.trim()) { input.value = value; copied++; }
    }
    if (!copied) return config.toast("All available vital-sign fields already contain values.");
    current.dirty = true;
    const note = document.querySelector("[data-clinical-copy-note]");
    if (note) note.textContent = "Filled "+copied+" blank fields from the saved form. Verify these previous measurements before saving. The original form is unchanged.";
  }
  function patchFor(current, form, status = "draft") {
    const fd = new FormData(form);
    return {expectedRevision:current.record.revision,status,
      serviceIds:current.initial?services(current.record).map(service=>service.id):fd.getAll("serviceIds").map(String),
      attachmentIds:files(current.record).filter(file=>!current.removedFiles.has(file.id)).map(file=>file.id),
      notes:current.initial?current.record.notes||{}:form.querySelector("[data-clinical-notes]")?.hidden?{}:Object.fromEntries(Object.keys(AlphaClinical.notes).map(field=>[field,String(fd.get("note_"+field)||"")])),
      vitals:Object.fromEntries(Object.keys(AlphaClinical.vitals).map(field=>[field,String(fd.get("vital_"+field)||"")]))};
  }
  function busy(current, value) {
    current.busy = value;
    document.querySelectorAll(".clinical-record-modal button, .clinical-record-modal input, .clinical-record-modal select, .clinical-record-modal textarea").forEach(control=>control.disabled=value);
  }
  function accept(current, response) {
    const record = response?.record;
    if (!record || record.id !== (current.record?.id || current.id) || !Number.isSafeInteger(record.revision) || record.revision <= (current.record?.revision || 0) ||
        (current.patient.userId ? record.userId !== current.patient.userId : record.clinicRecordId !== current.patient.clinicRecordId)) throw Error("The server did not confirm this patient's record. Keep this screen open and retry.");
    const entry = cache.get(patientKey(current.patient));
    entry.records = [record,...entry.records.filter(row=>row.id!==record.id)];
    return record;
  }
  const fileBase64 = file => new Promise((resolve,reject) => {
    const reader = new FileReader(); reader.onerror=()=>reject(Error("The result file could not be read."));
    reader.onload=()=>resolve(String(reader.result).split(",")[1]); reader.readAsDataURL(file);
  });
  async function save(event) {
    const form = event.target;
    if (!["clinicalServiceForm","clinicalRecordForm"].includes(form.id)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const session = context(), current = activeModal;
    if (!session || !current || !currentScope(current) || current.busy || current.loading || current.error) return;
    const creating = current.type === "create", fd = new FormData(form), finishing = event.submitter?.value === "complete", target = finishing ? "awaiting_review" : event.submitter?.value || "draft";
    if (finishing && !cache.get(patientKey(current.patient))?.canRelease) return modalError("A doctor or designated clinical reviewer must complete and send this record.");
    if (finishing && (current.initial || current.record?.status !== "awaiting_review")) return modalError("Finish & Request Review before completing and sending this record.");
    const patch = creating ? null : patchFor(current,form,target);
    const ids = creating ? fd.getAll("serviceIds").map(String) : patch.serviceIds;
    if (!ids.length) return modalError("Select at least one clinic service.");
    busy(current,true);
    try {
      if (creating) {
        const entry = cache.get(patientKey(current.patient)), selected = ids.map(id=>entry.services.find(service=>service.id===id));
        if(selected.some(service=>!service))throw Error("Refresh the service list and select available services.");
        const record = {...(current.preview?.record || {id:current.id,...identity(current.patient),status:"draft",revision:0,visitAt:new Date().toISOString(),...entry.formVitals,notes:{},attachments:[]}),services:selected,serviceName:selected.map(service=>service.name).join(" + "),documentationMode:selected.some(service=>service.documentationMode!=="vitals_only")?"clinical_notes":"vitals_only"};
        // Continue is a local preview. The first confirmed Save creates
        // the visit, so closing an untouched vital-sign screen creates no record.
        openRecord(current.patient,record.id,true,record);
        activeModal.unsaved = current.preview ? current.preview.unsaved : true;
        activeModal.dirty = current.dirty;
        return;
      }
      if(current.unsaved){
        const source=current.record.vitalsSource;
        const created=await config.api.createClinicalRecord(session.token,{id:current.record.id,...identity(current.patient),serviceIds:patch.serviceIds,expectedVitalsSource:source?{recordKey:source.recordKey,revision:source.revision,recordedAt:source.recordedAt}:null});
        if(!currentScope(current))return;current.record=accept(current,created);current.unsaved=false;
      }
      const sendPatch = revision => ({...patch,expectedRevision:revision,attachmentIds:files(current.record).filter(file=>!current.removedFiles.has(file.id)).map(file=>file.id)});
      const response = await config.api.saveClinicalRecord(session.token,current.record.id,{...patch,expectedRevision:current.record.revision,status:current.pendingFiles.length?"draft":target});
      if (!currentScope(current)) return;
      current.record = accept(current,response); current.removedFiles.clear();
      while (current.pendingFiles.length) {
        const pendingFile = current.pendingFiles[0];
        const base64 = await fileBase64(pendingFile.file); if (!currentScope(current)) return;
        const uploaded = await config.api.attachClinicalFile(session.token,current.record.id,{id:pendingFile.id,expectedRevision:current.record.revision,serviceId:pendingFile.serviceId,name:pendingFile.file.name,mime:pendingFile.mime,base64});
        if (!currentScope(current)) return;
        current.record = accept(current,uploaded);
        if (!files(current.record).some(file=>file.id===pendingFile.id)) throw Error("The server did not confirm the result file. Retry to finish uploading.");
        current.pendingFiles.shift();
        revokePendingImage(pendingFile);
        const savedFiles=document.querySelector("[data-clinical-saved-files]");
        if(savedFiles)savedFiles.outerHTML=attachmentRows(current.record,true);
        pendingRows(current);
        busy(current,true);
      }
      if (current.record.status !== target) {
        const final = await config.api.saveClinicalRecord(session.token,current.record.id,sendPatch(current.record.revision));
        if (!currentScope(current)) return; current.record = accept(current,final);
      }
      if (finishing) {
        const released = await config.api.releaseClinicalRecord(session.token,current.record.id,{expectedRevision:current.record.revision});
        if (!currentScope(current)) return;
        current.record = accept(current,released);
        if (current.record.status !== "released") throw Error("The server did not confirm completion. Keep this screen open and retry.");
      }
      if(current.initial)config.showHistory(current.patient.id);else config.invalidate(current.patient.id);
      openRecord(current.patient,current.record.id);
      config.toast(finishing ? current.patient.userId ? "Record completed and sent. The patient has been notified and can view it in Medical Records." : "Clinic-only record completed. No mobile patient account is linked." : target==="awaiting_review"?"Preparation finished. A doctor or designated reviewer must complete and send the record. It is not visible to the patient yet.":"Draft saved. The visit is still In progress and is not visible to the patient.");
    } catch (error) { if (currentScope(current)) modalError(error.message || "The record was not saved.",error.status===409); }
    finally {
      if (currentScope(current)) {
        if (current.type === "record") {
          document.querySelector(".clinical-record-modal .modal-footer").innerHTML = recordFooter(current.record,current.initial,cache.get(patientKey(current.patient))?.canRelease,current.patient);
          const status = document.querySelector(".clinical-record-heading > .clinical-status");
          if (status) status.textContent = label(current.record.status,current.record);
        }
        busy(current,false);
      }
    }
  }
  async function release() {
    const session = context(), current = activeModal;
    if (!session || !current || current.type !== "record" || !currentScope(current) || current.busy) return;
    const form = document.querySelector("#clinicalRecordForm");
    if (form) await save({target:form,submitter:{value:"complete"},preventDefault(){},stopImmediatePropagation(){}});
  }
  function pendingRows(current) {
    document.querySelector("[data-clinical-pending-files]").innerHTML = current.pendingFiles.map(file => {
      const id = esc(file.id), name = esc(file.file.name);
      const service = document.querySelector('#clinicalAttachmentService option[value="'+CSS.escape(file.serviceId)+'"]');
      const image = file.previewUrl
        ? `<img data-clinical-pending-image src="${esc(file.previewUrl)}" alt="Preview of ${name}" decoding="async">`
        : "";
      const open = image ? "" : `<button type="button" class="btn btn-secondary btn-sm" data-clinical-file-open="${id}">${resultFileAction(file.mime)}</button>`;
      return `<div class="clinical-attachment-row"><div><strong>${name}</strong><small>Pending upload · ${esc(service?.textContent || file.serviceId)}</small>${image}</div><div class="actions">${open}<button type="button" class="btn btn-secondary btn-sm" data-clinical-pending-remove="${id}">Remove</button></div></div>`;
    }).join("");
  }
  function confirmInline(current, deleting) {
    const modal = document.querySelector(".clinical-record-modal");
    if (!modal || modal.querySelector("[data-clinical-confirmation]")) return;
    const layer = document.createElement("div"); layer.className = "queue-action-layer"; layer.dataset.clinicalConfirmation = "";
    layer.innerHTML = '<section class="queue-action-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="clinicalConfirmTitle"><h3 id="clinicalConfirmTitle">'+(deleting?'Delete this unreleased record?':'Discard unsaved changes?')+'</h3><p>'+(deleting?'This removes the visit from active records. Its audit history is retained. Released records cannot be deleted.':'Your unsaved changes and selected files will not be kept.')+'</p><div class="actions"><button type="button" class="btn btn-secondary" data-clinical-confirm-cancel>Keep Editing</button><button type="button" class="btn" '+(deleting?'data-clinical-delete-confirm':'data-clinical-discard-confirm')+'>'+(deleting?'Delete Record':'Discard')+'</button></div></section>';
    modal.append(layer); modal.setAttribute("aria-modal","false");
    for (const child of modal.children) if (child!==layer) child.inert=true;
    layer.querySelector("button").focus();
  }
  function cancelInline() {
    const modal=document.querySelector(".clinical-record-modal"); if(!modal)return;
    modal.querySelector("[data-clinical-confirmation]")?.remove();
    for(const child of modal.children)child.inert=false;
    modal.setAttribute("aria-modal","true"); modal.querySelector(".modal-close")?.focus();
  }
  async function deleteRecord() {
    const session=context(),current=activeModal;
    if(!session||!current||!currentScope(current)||current.busy)return;
    busy(current,true);
    try {
      const response=await config.api.deleteClinicalRecord(session.token,current.record.id,{expectedRevision:current.record.revision});
      if(!currentScope(current))return;
      if(response?.deleted!==true||response.id!==current.record.id)throw Error("The server did not confirm deletion.");
      const entry=cache.get(patientKey(current.patient));entry.records=entry.records.filter(row=>row.id!==response.id);
      clearModalFilePreviews(current);
      activeModal=null;config.closeModal();config.invalidate(current.patient.id);config.toast("Unreleased record deleted. Audit history retained.");
    }catch(error){if(currentScope(current)){cancelInline();modalError(error.message||"The record was not deleted.",error.status===409);}}
    finally{if(currentScope(current))busy(current,false);}
  }
  function clearFilePreview(current) {
    if (current?.previewUrl) { URL.revokeObjectURL(current.previewUrl); delete current.previewUrl; }
    if (current?.pdfPreview) {
      const task = current.pdfPreview;
      delete current.pdfPreview;
      void task.destroy().catch(() => {});
    }
  }
  function revokePendingImage(file) {
    if (file?.previewUrl) {
      URL.revokeObjectURL(file.previewUrl);
      delete file.previewUrl;
    }
  }
  function clearModalFilePreviews(current) {
    clearFilePreview(current);
    for (const file of current?.pendingFiles || []) revokePendingImage(file);
  }
  async function renderResultPdf(current, preview, blob) {
    const container = preview.querySelector(".clinical-pdf-preview");
    const status = container.querySelector("[role=status]");
    const previous = container.querySelector("[data-pdf-previous]");
    const next = container.querySelector("[data-pdf-next]");
    const canvas = container.querySelector("canvas");
    const isOpen = () => container.isConnected && currentScope(current);
    try {
      const pdfjs = await import("../../node_modules/pdfjs-dist/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("../node_modules/pdfjs-dist/build/pdf.worker.mjs", document.baseURI).href;
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (!isOpen()) return;
      const task = pdfjs.getDocument({ data: bytes, isEvalSupported: false, useWasm: false, maxImageSize: 16000000 });
      current.pdfPreview = task;
      const pdf = await task.promise;
      async function renderPage(number) {
        if (!isOpen()) return;
        previous.disabled = next.disabled = true;
        canvas.hidden = true;
        status.setAttribute("data-desktop-spinner", "");
        status.textContent = "Loading page " + number + "…";
        try {
          const page = await pdf.getPage(number);
          if (!isOpen()) return;
          const size = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: Math.min(1100 / size.width, 1600 / size.height) });
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({ canvas, viewport }).promise;
          page.cleanup();
          if (!isOpen()) return;
          canvas.hidden = false;
          status.textContent = "Page " + number + " of " + pdf.numPages;
        } catch {
          if (isOpen()) status.textContent = "This page could not be displayed. Download the PDF to open it.";
        } finally {
          if (isOpen()) {
            status.removeAttribute("data-desktop-spinner");
            previous.onclick = () => { void renderPage(number - 1); };
            next.onclick = () => { void renderPage(number + 1); };
            previous.disabled = number <= 1;
            next.disabled = number >= pdf.numPages;
          }
        }
      }
      await renderPage(1);
      if (isOpen() && pdf.numPages > 1) container.querySelector(".clinical-pdf-pages").hidden = false;
    } catch {
      if (isOpen()) {
        status.removeAttribute("data-desktop-spinner");
        status.textContent = "This PDF could not be displayed. Download it to open it.";
      }
    }
  }
  async function showResultFile(current, preview, { id, name, mime, blob }) {
    const content = ["text/plain", "text/csv"].includes(mime) ? await blob.slice(0, 100000).text() : null;
    if (!currentScope(current)) return;
    clearFilePreview(current);
    const url = URL.createObjectURL(blob);
    current.previewUrl = url;
    preview.dataset.fileId = id;
    const caption = '<strong>'+esc(name)+'</strong><a class="btn btn-secondary btn-sm" href="'+url+'" download="'+esc(name)+'">Download File</a>';
    if (isResultImage(mime)) {
      preview.innerHTML = '<figure class="clinical-file-preview clinical-image-preview"><figcaption>'+caption+'</figcaption><img src="'+url+'" alt="'+esc(name)+'"></figure>';
    } else if (mime === "application/pdf") {
      preview.innerHTML = '<figure class="clinical-file-preview"><figcaption>'+caption+'</figcaption><div class="clinical-pdf-preview"><div class="clinical-pdf-pages" hidden><button type="button" class="btn btn-secondary btn-sm" data-pdf-previous disabled>Previous Page</button><button type="button" class="btn btn-secondary btn-sm" data-pdf-next disabled>Next Page</button></div><p role="status" data-desktop-spinner>Loading PDF…</p><canvas aria-label="PDF preview: '+esc(name)+'" hidden></canvas></div></figure>';
      await renderResultPdf(current, preview, blob);
    } else if (content !== null) {
      const notice = blob.size > 100000 ? '<p class="clinical-field-hint">This is a partial preview. Download the file to view the full document.</p>' : "";
      preview.innerHTML = '<section class="clinical-text-preview"><div>'+caption+'</div>'+notice+'<pre>'+esc(content)+'</pre></section>';
    } else {
      preview.innerHTML = '<section class="clinical-text-preview"><div>'+caption+'</div><p class="clinical-field-hint">Open the downloaded file in its application.</p></section>';
      preview.querySelector("a").click();
    }
    preview.scrollIntoView({ block: "start" });
  }
  async function viewFile(id) {
    const session=context(),current=activeModal;
    if(!session||!current||!currentScope(current)||current.busy)return;
    const selected = current.pendingFiles.find(file => file.id === id);
    const metadata = files(current.record).find(file => file.id === id && !current.removedFiles.has(id));
    const preview=document.querySelector("[data-clinical-file-preview]");
    if (!preview || (!selected && !metadata)) return;
    clearFilePreview(current);
    preview.innerHTML='<p role="status" data-desktop-spinner>Opening result file…</p>';
    busy(current,true);
    try {
      if (selected) {
        await showResultFile(current, preview, { id, name: selected.file.name, mime: selected.mime, blob: selected.file.slice(0, selected.file.size, selected.mime) });
        return;
      }
      const result=await config.api.clinicalAttachment(session.token,current.record.id,id);
      if(!currentScope(current))return;
      const file=result?.attachment;
      if (!file || file.id !== id || file.mime !== metadata.mime || !RESULT_FILE_MIMES.has(file.mime) || typeof file.base64 !== "string" || file.base64.length > 2800000) {
        throw Error("The clinic server did not return a valid result file.");
      }
      const bytes = Uint8Array.from(atob(file.base64), character => character.charCodeAt(0));
      if (bytes.length !== metadata.size) throw Error("The clinic server returned an incomplete result file.");
      await showResultFile(current, preview, { id, name: metadata.name, mime: file.mime, blob: new Blob([bytes], { type: file.mime }) });
    }catch(error){if(currentScope(current)){if(preview)preview.innerHTML="";modalError(error.message||"The result file could not be opened.");}}
    finally{if(currentScope(current))busy(current,false);}
  }
  function changed(event) {
    const current=activeModal;if(!current||!currentScope(current)||current.busy)return;
    const control=event.target;
    if(control.closest?.("#clinicalRecordForm"))current.dirty=true;
    if(control.closest?.("#clinicalServiceForm") && current.preview)current.dirty=true;
    if(control.name==="serviceIds"){
      const form=control.closest("form"),selected=[...form.querySelectorAll('[name="serviceIds"]:checked')].map(input=>input.value);
      if(current.type==="record"){
        if(!control.checked&&(files(current.record).some(file=>file.serviceId===control.value&&!current.removedFiles.has(file.id))||current.pendingFiles.some(file=>file.serviceId===control.value))){
          control.checked=true;return modalError("Remove the result files linked to this service before removing the service.");
        }
        const catalog=[...(cache.get(patientKey(current.patient))?.services||[]),...services(current.record)];
        const notes=form.querySelector("[data-clinical-notes]");
        const notesAllowed=selected.some(id=>catalog.some(service=>service.id===id&&service.documentationMode!=="vitals_only"))||Object.values(current.record.notes||{}).some(Boolean);
        if(!notesAllowed&&[...notes.querySelectorAll("textarea")].some(input=>input.value.trim())){
          control.checked=true;return modalError("Clear the unsaved clinical notes before removing the last consultation service.");
        }
        notes.hidden=!notesAllowed;
        const attachmentSelect=document.getElementById("clinicalAttachmentService"),value=attachmentSelect.value;
        attachmentSelect.innerHTML=selected.map(id=>'<option value="'+esc(id)+'">'+esc(catalog.find(service=>service.id===id)?.name||id)+'</option>').join("");
        if(selected.includes(value))attachmentSelect.value=value;
      }
      const count=document.querySelector("[data-clinical-count]");if(count)count.textContent=selected.length+" service"+(selected.length===1?"":"s")+" selected";
    }
    if(control.hasAttribute?.("data-clinical-file")){
      const serviceId=document.getElementById("clinicalAttachmentService").value;
      const added=[...control.files];control.value="";
      const retained=files(current.record).filter(file=>!current.removedFiles.has(file.id));
      if (!added.length) return;
      if (!serviceId) return modalError("Select a service before choosing result files.");
      if(retained.length+current.pendingFiles.length+added.length>8||retained.reduce((sum,file)=>sum+file.size,0)+current.pendingFiles.reduce((sum,file)=>sum+file.file.size,0)+added.reduce((sum,file)=>sum+file.size,0)>8388608)return modalError("A visit supports up to 8 files and 8 MB in total.");
      if(added.some(file=>!resultFileMime(file)||!file.size||file.size>2097152))return modalError("Choose a PDF, image, text, Word, Excel, or PowerPoint file up to 2 MB each.");
      current.pendingFiles.push(...added.map(file => {
        const mime = resultFileMime(file);
        const previewUrl = isResultImage(mime) ? URL.createObjectURL(file.slice(0, file.size, mime)) : "";
        return { id: "file_"+crypto.randomUUID(), file, mime, serviceId, previewUrl };
      }));
      pendingRows(current);
    }
  }
  function init(options) {
    config=options;
    const modalRoot = document.getElementById("modalRoot");
    if (modalRoot) new MutationObserver(() => {
      if (activeModal && !modalRoot.querySelector(".clinical-record-modal")) {
        clearModalFilePreviews(activeModal);
        activeModal = null;
      }
    }).observe(modalRoot, { childList: true });
    const run = (control, work, scope) => root.AlphaDesktopLoading ? root.AlphaDesktopLoading.run(control, work, scope) : work();
    document.addEventListener("submit", event => {
      if (!["clinicalServiceForm", "clinicalRecordForm"].includes(event.target.id)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      return run(event.submitter, () => save(event), event.target);
    }, true);
    document.addEventListener("input",event=>{if(event.target.closest?.("#clinicalRecordForm")&&activeModal?.type==="record"&&!activeModal.busy)activeModal.dirty=true;},true);
    document.addEventListener("change",changed,true);
    document.addEventListener("click",event=>{
      const current=activeModal,close=event.target.closest?.("[data-close-modal],[data-modal-backdrop]");
      if(current&&document.querySelector(".clinical-record-modal")&&close&&(close.hasAttribute("data-close-modal")||event.target===close)){
        if(current.busy||current.dirty){event.preventDefault();event.stopImmediatePropagation();if(!current.busy)confirmInline(current,false);return;}
      }
      const control=event.target.closest("[data-clinical-action],[data-clinical-open],[data-clinical-retry],[data-clinical-release],[data-clinical-reload],[data-clinical-copy-vitals],[data-clinical-back-services],[data-clinical-service-retry],[data-clinical-file-open],[data-clinical-file-remove],[data-clinical-pending-remove],[data-clinical-delete],[data-clinical-delete-confirm],[data-clinical-confirm-cancel],[data-clinical-discard-confirm]");
      if(!control)return;
      event.preventDefault();event.stopImmediatePropagation();const patient=config.patient();if(!patient)return;
      if(control.hasAttribute("data-clinical-action"))return openAction(patient);
      if(control.hasAttribute("data-clinical-open"))return openRecord(patient,control.dataset.clinicalOpen);
      if(control.hasAttribute("data-clinical-retry"))return run(control, () => load(patient, true));
      if(control.hasAttribute("data-clinical-service-retry")&&activeModal?.type==="create"&&!activeModal.loading){
        const content=serviceContent(activeModal.patient,null,true);activeModal.error=false;
        activeModal.element.querySelector(".modal-body").innerHTML=content.body;activeModal.element.querySelector(".modal-footer").innerHTML=content.footer;
        activeModal.element.setAttribute("aria-busy","true");return void refreshServices(activeModal);
      }
      if(!current||!currentScope(current)||current.busy)return;
      if(control.hasAttribute("data-clinical-back-services"))return backToServices(current);
      if(control.hasAttribute("data-clinical-release"))return run(control, release);
      if(control.hasAttribute("data-clinical-copy-vitals"))return copyFormVitals();
      if(control.hasAttribute("data-clinical-file-open"))return run(control, () => viewFile(control.dataset.clinicalFileOpen));
      if(control.hasAttribute("data-clinical-confirm-cancel"))return cancelInline();
      if(control.hasAttribute("data-clinical-discard-confirm"))return config.closeModal();
      if(control.hasAttribute("data-clinical-delete"))return confirmInline(current,true);
      if(control.hasAttribute("data-clinical-delete-confirm"))return run(control, deleteRecord);
      const removedId = control.dataset.clinicalFileRemove || control.dataset.clinicalPendingRemove;
      if (removedId) {
        const preview = document.querySelector("[data-clinical-file-preview]");
        if (preview?.dataset.fileId === removedId) {
          clearFilePreview(current);
          preview.replaceChildren();
          delete preview.dataset.fileId;
        }
        current.dirty = true;
        if (control.hasAttribute("data-clinical-file-remove")) {
          current.removedFiles.add(removedId);
          control.closest("[data-clinical-file-row]").remove();
        } else {
          revokePendingImage(current.pendingFiles.find(file => file.id === removedId));
          current.pendingFiles = current.pendingFiles.filter(file => file.id !== removedId);
          pendingRows(current);
        }
        return;
      }
      if(control.hasAttribute("data-clinical-reload"))void load(patient,true).then(()=>{
        if(!currentScope(current))return;
        if(current.unsaved){
          const entry=cache.get(patientKey(patient));if(entry?.error)return modalError(entry.error);
          if(entry.records.some(record=>record.id===current.record.id))return openRecord(patient,current.record.id);
          const record={...current.record,...entry.formVitals,vitals:entry.formVitals?.vitals||{}};
          if(!entry.formVitals?.vitalsSource)delete record.vitalsSource;
          openRecord(patient,record.id,true,record);
        }else openRecord(patient,current.record.id);
      });
    },true);
    document.addEventListener("keydown",event=>{
      if(event.key!=="Escape"||!activeModal||!document.querySelector(".clinical-record-modal"))return;
      if(activeModal.busy||document.querySelector("[data-clinical-confirmation]")||activeModal.dirty){
        event.preventDefault();event.stopImmediatePropagation();
        if(!activeModal.busy){if(document.querySelector("[data-clinical-confirmation]"))cancelInline();else confirmInline(activeModal,false);}
      }
    },true);
    setInterval(()=>{const session=context(),patient=config.patient();if(session&&patient&&config.isHistoryActive()&&!document.querySelector(".clinical-record-modal")&&!pending.has(patientKey(patient)))void load(patient,true,true);},15000);
  }
  function invalidatePatient(patient) {context();const id=patientKey(patient);cache.delete(id);pending.delete(id);}
  root.AlphaClinicalWorkspace={init,render,invalidatePatient};
})(window);
