const STORAGE_KEY = "ecoBloomPlantJournalV1";
const DB_NAME = "ecoBloomPhotos";
const STORE_NAME = "photos";

const menuButton = document.getElementById("menuButton");
const nav = document.getElementById("nav");
const plantForm = document.getElementById("plantForm");
const plantDashboard = document.getElementById("plantDashboard");
const updateForm = document.getElementById("updateForm");
const storageWarning = document.getElementById("storageWarning");

document.getElementById("year").textContent = new Date().getFullYear();

menuButton.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  menuButton.setAttribute("aria-expanded", "false");
}));

function readJournal() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    storageWarning.textContent = "This browser could not read the saved journal. Try another browser or device.";
    return null;
  }
}
function writeJournal(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    storageWarning.textContent = "The browser could not save this update. It may be out of storage space. Try removing a large photo.";
    return false;
  }
}
function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}
function escapeText(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function renderJournal() {
  const journal = readJournal();
  if (!journal) {
    plantForm.hidden = false;
    plantDashboard.hidden = true;
    return;
  }
  plantForm.hidden = true;
  plantDashboard.hidden = false;
  document.getElementById("displayPlantName").textContent = journal.name;
  document.getElementById("displayPlantDate").textContent = `Planted ${formatDate(journal.date)}`;
  const timeline = document.getElementById("timeline");
  timeline.innerHTML = "";
  [...(journal.updates || [])].reverse().forEach(update => {
    const entry = document.createElement("article");
    entry.className = "timeline-entry";
    const time = document.createElement("time");
    time.textContent = formatDate(update.date);
    entry.appendChild(time);
    if (update.text) {
      const paragraph = document.createElement("p");
      paragraph.textContent = update.text;
      entry.appendChild(paragraph);
    }
    if (update.photo) {
      const image = document.createElement("img");
      image.src = update.photo;
      image.alt = "Photo added to this plant growth diary";
      entry.appendChild(image);
    }
    timeline.appendChild(entry);
  });
}

plantForm.addEventListener("submit", event => {
  event.preventDefault();
  const name = document.getElementById("plantName").value.trim();
  const date = document.getElementById("plantDate").value;
  const note = document.getElementById("firstNote").value.trim();
  if (!name || !date) return;

  if (plantForm.dataset.editing === "true") {
    const old = readJournal() || { updates: [] };
    const updates = old.updates || [];
    if (updates.length && note !== (updates[0].text || "")) updates[0].text = note;
    if (!updates.length && note) updates.push({ date: new Date().toISOString().slice(0, 10), text: note, photo: "" });
    if (writeJournal({ name, date, updates })) {
      delete plantForm.dataset.editing;
      storageWarning.textContent = "";
      renderJournal();
    }
    return;
  }

  const data = { name, date, updates: [] };
  if (note) data.updates.push({ date: new Date().toISOString().slice(0, 10), text: note, photo: "" });
  if (writeJournal(data)) renderJournal();
});

updateForm.addEventListener("submit", async event => {
  event.preventDefault();
  const journal = readJournal();
  if (!journal) return;
  const text = document.getElementById("updateText").value.trim();
  const file = document.getElementById("updatePhoto").files[0];
  if (!text && !file) {
    storageWarning.textContent = "Add a note or choose a photo before saving an update.";
    return;
  }
  let photo = "";
  if (file) {
    if (!file.type.startsWith("image/")) {
      storageWarning.textContent = "Please choose an image file.";
      return;
    }
    if (file.size > 1_500_000) {
      storageWarning.textContent = "Please choose an image smaller than 1.5 MB so it can be saved reliably in this browser.";
      return;
    }
    photo = await fileToDataUrl(file);
  }
  journal.updates = journal.updates || [];
  journal.updates.push({ date: new Date().toISOString().slice(0, 10), text, photo });
  if (writeJournal(journal)) {
    document.getElementById("updateText").value = "";
    document.getElementById("updatePhoto").value = "";
    storageWarning.textContent = "";
    renderJournal();
  }
});

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

document.getElementById("editPlant").addEventListener("click", () => {
  const journal = readJournal();
  if (!journal) return;
  document.getElementById("plantName").value = journal.name;
  document.getElementById("plantDate").value = journal.date;
  const firstNote = journal.updates?.[0]?.text || "";
  document.getElementById("firstNote").value = firstNote;
  plantDashboard.hidden = true;
  plantForm.hidden = false;
  storageWarning.textContent = "Edit your details and save again. Your existing diary entries will be kept.";
  // Preserve existing updates when the form is resubmitted.
  plantForm.dataset.editing = "true";
});


document.getElementById("deletePlant").addEventListener("click", () => {
  if (!confirm("Delete this plant journal from this device? This cannot be undone.")) return;
  localStorage.removeItem(STORAGE_KEY);
  plantForm.reset();
  storageWarning.textContent = "";
  renderJournal();
});

const today = new Date().toISOString().slice(0, 10);
document.getElementById("plantDate").max = today;
renderJournal();
