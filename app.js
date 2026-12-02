
const SUPABASE_URL = "phzntuxyxcandgqurvnk";
const SUPABASE_KEY = "sb_publishable_lwXYePJIae_y072D_U5Ybg_TlszpNLR";




const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const EDGE_FUNCTION_URL =
  SUPABASE_URL + "/functions/v1/Abishek-website";

let ownerLoggedIn = false;

const $ = id => document.getElementById(id);

function message(text) {
  $("adminMessage").textContent = text;
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function validHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function normalizeInstagram(value) {
  return value.replace(/^@/, "").trim();
}

// EDGE FUNCTION REQUEST
async function ownerRequest(action, payload = {}) {
  const { data } = await db.auth.getSession();

  const response = await fetch(EDGE_FUNCTION_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": SUPABASE_KEY,
      "Authorization": data.session
        ? `Bearer ${data.session.access_token}`
        : `Bearer ${SUPABASE_KEY}`
    },
    body: JSON.stringify({
      action,
      ...payload
    })
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.error || "Request failed");
  }

  return result;
}

// LOAD WEBSITE DETAILS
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

  $("heroName").textContent = data.owner_name;
  $("heroRole").textContent = data.role;
  $("instagramText").textContent = data.instagram;

  if (validHttpUrl(data.instagram_url)) {
    $("instagramLink").href = data.instagram_url;
    $("contactInstagram").href = data.instagram_url;
  }

  $("contactName").textContent = data.contact_name;
  $("contactEmail").textContent = data.email;
  $("contactPhone").textContent = data.phone;
  $("contactInsta").textContent = data.instagram;

  $("emailLink").href = "mailto:" + data.email;
  $("phoneLink").href =
    "tel:" + data.phone.replace(/[^\d+]/g, "");

  $("driveLink").hidden = true;

  if (data.drive_url && validHttpUrl(data.drive_url)) {
    $("driveLink").href = data.drive_url;
    $("driveLink").hidden = false;
  }

  $("unlockButton").textContent = data.is_unlocked
    ? "Portfolio Unlocked"
    : "Unlock Portfolio";

  $("lockButton").textContent = data.is_unlocked
    ? "Lock Portfolio"
    : "Portfolio Locked";
}

// LOAD VIDEOS
async function loadVideos() {
  const { data, error } = await db
    .from("videos")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    return;
  }

  const { data: settings } = await db
    .from("site_settings")
    .select("is_unlocked")
    .eq("id", 1)
    .single();

  const list = $("videoList");

  if (!data || data.length === 0) {
    list.innerHTML = `
      <div class="video-card empty">
        <span>▣</span>
        <p>COMING SOON</p>
      </div>`;
    return;
  }

  if (!settings?.is_unlocked) {
    list.innerHTML = `
      <div class="video-card empty">
        <span>🔒</span>
        <p>PORTFOLIO LOCKED</p>
      </div>`;
    return;
  }

  list.innerHTML = data.map(v => `
    <article class="video-card">
      <video controls preload="metadata"
        src="${safe(v.video_url)}"></video>
      <h3>${safe(v.title)}</h3>
      <p>${safe(v.description)}</p>
      ${ownerLoggedIn
        ? `<button class="delete-btn"
            data-delete="${safe(v.id)}">Delete Video</button>`
        : ""}
    </article>
  `).join("");

  list.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", () =>
      deleteVideo(button.dataset.delete)
    );
  });
}

// LOGIN MODAL
$("ownerButton").onclick = () => {
  $("loginModal").classList.add("show");
};

$("closeLogin").onclick = () => {
  $("loginModal").classList.remove("show");
};

$("closeAdmin").onclick = () => {
  $("adminModal").classList.remove("show");
};

// OWNER LOGIN
$("loginButton").onclick = async () => {
  const password = $("ownerPassword").value;

  if (!password) {
    $("loginMessage").textContent = "Enter owner password.";
    return;
  }

  try {
    const result = await ownerRequest("login", { password });

    if (result.success) {
      ownerLoggedIn = true;
      $("loginModal").classList.remove("show");
      $("adminModal").classList.add("show");

      $("ownerPassword").value = "";

      await fillAdmin();
      await loadVideos();
    }
  } catch (error) {
    $("loginMessage").textContent = error.message;
  }
};

// LOAD ADMIN DETAILS
async function fillAdmin() {
  const { data, error } = await db
    .from("site_settings")
    .select("*")
    .eq("id", 1)
    .single();

  if (error || !data) return;

  $("editName").value = data.owner_name || "";
  $("editRole").value = data.role || "";
  $("editInstagram").value = data.instagram || "";
  $("editInstagramUrl").value = data.instagram_url || "";
  $("editContactName").value = data.contact_name || "";
  $("editEmail").value = data.email || "";
  $("editPhone").value = data.phone || "";
  $("editDrive").value = data.drive_url || "";
}

// SAVE SETTINGS
$("saveSettings").onclick = async () => {
  if (!ownerLoggedIn) return;

  const instagramUrl = $("editInstagramUrl").value.trim();
  const driveUrl = $("editDrive").value.trim();

  if (instagramUrl && !validHttpUrl(instagramUrl)) {
    return message("Invalid Instagram URL");
  }

  if (driveUrl && !validHttpUrl(driveUrl)) {
    return message("Invalid Google Drive URL");
  }

  const values = {
    owner_name: $("editName").value.trim(),
    role: $("editRole").value.trim(),
    instagram: normalizeInstagram(
      $("editInstagram").value
    ),
    instagram_url: instagramUrl,
    contact_name: $("editContactName").value.trim(),
    email: $("editEmail").value.trim(),
    phone: $("editPhone").value.trim(),
    drive_url: driveUrl
  };

  try {
    await ownerRequest("saveSettings", { values });
    message("Website details updated!");
    await loadSettings();
  } catch (error) {
    message(error.message);
  }
};

// UPLOAD VIDEO
$("uploadButton").onclick = async () => {
  if (!ownerLoggedIn) return;

  const file = $("videoFile").files[0];
  const title = $("videoTitle").value.trim();
  const description =
    $("videoDescription").value.trim();

  if (!file || !title) {
    return message("Enter video title and choose a video.");
  }

  const allowed = [
    "video/mp4",
    "video/webm",
    "video/quicktime"
  ];

  if (!allowed.includes(file.type)) {
    return message("Choose MP4, WebM or MOV.");
  }

  if (file.size > 100 * 1024 * 1024) {
    return message("Maximum upload size is 100 MB.");
  }

  message("Uploading video...");

  try {
    await ownerRequest("uploadVideo", {
      title,
      description,
      fileName: file.name,
      contentType: file.type
    });

    message(
      "Upload request sent. Check Edge Function response."
    );
  } catch (error) {
    message(error.message);
  }
};

// DELETE VIDEO
async function deleteVideo(id) {
  if (!ownerLoggedIn) return;
  if (!confirm("Delete this video?")) return;

  try {
    await ownerRequest("deleteVideo", { id });
    message("Video deleted.");
    await loadVideos();
  } catch (error) {
    message(error.message);
  }
}

// LOCK / UNLOCK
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
$("logoutButton").onclick = async () => {
  try {
    await ownerRequest("logout");
  } catch (error) {
    console.error(error);
  }

  ownerLoggedIn = false;
  $("adminModal").classList.remove("show");
  await loadVideos();
};

// INITIAL LOAD
async function init() {
  await loadSettings();
  await loadVideos();
}

init();
