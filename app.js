 // SUPABASE CONFIGURATION
const SUPABASE_URL =
  "https://phzntuxyxcandgqurvnk.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_lwXYePJIae_y072D_U5Ybg_TlszpNLR";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const EDGE_FUNCTION_URL =
  SUPABASE_URL + "/functions/v1/Abishek-website";

let ownerLoggedIn = false;
let ownerPasswordSession = "";

const $ = id => document.getElementById(id);


// SAFE TEXT
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}


// MESSAGES
function message(text) {
  $("adminMessage").textContent = text;
}


// URL VALIDATION
function validHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ||
           url.protocol === "http:";
  } catch {
    return false;
  }
}


// EDGE FUNCTION REQUEST
async function ownerRequest(action, values = {}) {

  if (!ownerPasswordSession) {
    throw new Error("Please login again.");
  }

  const form = new FormData();

  form.append("password", ownerPasswordSession);
  form.append("action", action);

  Object.entries(values).forEach(([key, value]) => {
    if (value instanceof File) {
      form.append(key, value);
    } else if (typeof value === "object" && value !== null) {
      form.append(key, JSON.stringify(value));
    } else {
      form.append(key, String(value));
    }
  });

  const response = await fetch(EDGE_FUNCTION_URL, {
    method: "POST",
    headers: {
      "apikey": SUPABASE_KEY
    },
    body: form
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error || "Request failed");
  }

  return result;
}


// LOAD WEBSITE SETTINGS
async function loadSettings() {

  const { data, error } = await db
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .single();

  if (error || !data) {
    console.error(error);
    return;
  }

  $("heroName").textContent = data.owner_name || "";
  $("heroRole").textContent = data.role || "";

  $("instagramText").textContent =
    data.instagram || "";

  if (validHttpUrl(data.instagram_url)) {
    $("instagramLink").href = data.instagram_url;
    $("contactInstagram").href = data.instagram_url;
  }

  $("contactName").textContent =
    data.contact_name || "";

  $("contactEmail").textContent =
    data.email || "";

  $("contactPhone").textContent =
    data.phone || "";

  $("contactInsta").textContent =
    data.instagram || "";

  $("emailLink").href =
    "mailto:" + (data.email || "");

  $("phoneLink").href =
    "tel:" + (data.phone || "").replace(/[^\d+]/g, "");

  // SINGLE GOOGLE DRIVE LINK
  const driveLink = $("driveLink");

  if (data.drive_url && validHttpUrl(data.drive_url)) {
    driveLink.href = data.drive_url;
    driveLink.hidden = false;
  } else {
    driveLink.hidden = true;
  }

  $("unlockButton").textContent =
    data.is_unlocked
      ? "Portfolio Unlocked"
      : "Unlock Portfolio";

  $("lockButton").textContent =
    data.is_unlocked
      ? "Lock Portfolio"
      : "Portfolio Locked";

  return data;
}


// LOAD FOUR VIDEO SLOTS
async function loadVideos() {

  const { data: settings } = await db
    .from("site_settings")
    .select("is_unlocked")
    .eq("id", 1)
    .single();

  const list = $("videoList");

  if (!settings?.is_unlocked) {
    list.innerHTML = `
      <div class="video-card empty">
        <span>🔒</span>
        <p>PORTFOLIO LOCKED</p>
      </div>`;
    return;
  }

  const { data, error } = await db
    .from("videos")
    .select("*")
    .order("slot", { ascending: true });

  if (error) {
    console.error(error);
    list.innerHTML = `
      <div class="video-card empty">
        <p>Unable to load videos.</p>
      </div>`;
    return;
  }

  const videos = data || [];

  list.innerHTML = [1, 2, 3, 4].map(slot => {

    const video = videos.find(v =>
      Number(v.slot) === slot
    );

    if (!video) {
      return `
        <article class="video-card empty">
          <span>▣</span>
          <h3>VIDEO 0${slot}</h3>
          <p>COMING SOON</p>
        </article>`;
    }

    return `
      <article class="video-card">

        <video
          controls
          preload="metadata"
          src="${safe(video.video_url)}">
        </video>

        <h3>VIDEO 0${slot} - ${safe(video.title)}</h3>

        <p>${safe(video.description)}</p>

        ${ownerLoggedIn ? `
          <button
            class="delete-btn"
            data-delete="${safe(video.id)}">
            Delete Video
          </button>
        ` : ""}

      </article>`;

  }).join("");

  list.querySelectorAll("[data-delete]")
    .forEach(button => {

      button.addEventListener("click", () => {
        deleteVideo(button.dataset.delete);
      });

    });
}


// OPEN OWNER LOGIN
$("ownerButton").onclick = () => {
  $("loginMessage").textContent = "";
  $("loginModal").classList.add("show");
};


// CLOSE LOGIN
$("closeLogin").onclick = () => {
  $("loginModal").classList.remove("show");
};


// CLOSE DASHBOARD
$("closeAdmin").onclick = () => {
  $("adminModal").classList.remove("show");
};


// OWNER LOGIN
$("loginButton").onclick = async () => {

  const password = $("ownerPassword").value.trim();

  if (!password) {
    $("loginMessage").textContent =
      "Enter owner password.";
    return;
  }

  $("loginButton").disabled = true;
  $("loginMessage").textContent = "Checking password...";

  try {

    const previousPassword = ownerPasswordSession;
    ownerPasswordSession = password;

    await ownerRequest("login");

    ownerLoggedIn = true;

    $("loginModal").classList.remove("show");
    $("adminModal").classList.add("show");

    $("ownerPassword").value = "";

    await fillAdmin();
    await loadVideos();

    $("loginMessage").textContent = "";

  } catch (error) {

    ownerLoggedIn = false;
    ownerPasswordSession = "";

    $("loginMessage").textContent = error.message;

  } finally {
    $("loginButton").disabled = false;
  }
};


// LOAD OWNER DASHBOARD
async function fillAdmin() {

  const { data, error } = await db
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .single();

  if (error || !data) {
    message("Unable to load website details.");
    return;
  }

  $("editName").value = data.owner_name || "";
  $("editRole").value = data.role || "";

  $("editInstagram").value =
    data.instagram || "";

  $("editInstagramUrl").value =
    data.instagram_url || "";

  $("editContactName").value =
    data.contact_name || "";

  $("editEmail").value =
    data.email || "";

  $("editPhone").value =
    data.phone || "";

  $("editDrive").value =
    data.drive_url || "";
}


// SAVE WEBSITE SETTINGS
$("saveSettings").onclick = async () => {

  if (!ownerLoggedIn) return;

  const instagramUrl =
    $("editInstagramUrl").value.trim();

  const driveUrl =
    $("editDrive").value.trim();

  if (instagramUrl && !validHttpUrl(instagramUrl)) {
    return message("Invalid Instagram URL.");
  }

  if (driveUrl && !validHttpUrl(driveUrl)) {
    return message("Invalid Google Drive URL.");
  }

  const values = {
    owner_name: $("editName").value.trim(),
    role: $("editRole").value.trim(),
    instagram: $("editInstagram").value.trim().replace(/^@/, ""),
    instagram_url: instagramUrl,
    contact_name: $("editContactName").value.trim(),
    email: $("editEmail").value.trim(),
    phone: $("editPhone").value.trim(),
    drive_url: driveUrl
  };

  try {

    await ownerRequest("saveSettings", { values });

    message("Website details saved successfully!");

    await loadSettings();

  } catch (error) {
    message(error.message);
  }
};


// UPLOAD / REPLACE VIDEO
$("uploadButton").onclick = async () => {

  if (!ownerLoggedIn) return;

  const title = $("videoTitle").value.trim();

  const description =
    $("videoDescription").value.trim();

  const file = $("videoFile").files[0];

  if (!title || !file) {
    return message("Enter title and select video.");
  }

  if (!file.type.startsWith("video/")) {
    return message("Select a valid video file.");
  }

  if (file.size > 100 * 1024 * 1024) {
    return message("Maximum video size is 100 MB.");
  }

  // Slot selection will be added in HTML.
  const slotInput = $("videoSlot");

  if (!slotInput) {
    return message("Video slot field is missing in HTML.");
  }

  const slot = Number(slotInput.value);

  if (![1, 2, 3, 4].includes(slot)) {
    return message("Select Video 01 to 04.");
  }

  $("uploadButton").disabled = true;

  message("Uploading video... Please wait.");

  try {

    await ownerRequest("uploadVideo", {
      slot,
      title,
      description,
      file
    });

    message("Video uploaded successfully!");

    $("videoTitle").value = "";
    $("videoDescription").value = "";
    $("videoFile").value = "";

    await loadVideos();

  } catch (error) {

    message(error.message);

  } finally {
    $("uploadButton").disabled = false;
  }
};


// DELETE VIDEO
async function deleteVideo(id) {

  if (!ownerLoggedIn) return;

  if (!confirm("Are you sure you want to delete this video?")) {
    return;
  }

  try {

    await ownerRequest("deleteVideo", { id });

    message("Video deleted successfully.");

    await loadVideos();

  } catch (error) {
    message(error.message);
  }
}


// LOCK / UNLOCK PORTFOLIO
async function setPortfolioAccess(value) {

  if (!ownerLoggedIn) return;

  try {

    await ownerRequest("setPortfolioAccess", { value });

    message(value
      ? "Portfolio unlocked."
      : "Portfolio locked.");

    await loadSettings();
    await loadVideos();

  } catch (error) {
    message(error.message);
  }
}


$("unlockButton").onclick = () =>
  setPortfolioAccess(true);

$("lockButton").onclick = () =>
  setPortfolioAccess(false);


// LOGOUT
$("logoutButton").onclick = () => {

  ownerLoggedIn = false;
  ownerPasswordSession = "";

  $("adminModal").classList.remove("show");

  $("ownerPassword").value = "";

  loadVideos();
};


// INITIAL WEBSITE LOAD
async function init() {

  try {
    await loadSettings();
    await loadVideos();
  } catch (error) {
    console.error("Website loading error:", error);
  }

}

init();