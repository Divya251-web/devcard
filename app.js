const API = "https://api.github.com/users/";
const $ = id => document.getElementById(id);

// ---------- fetching ----------
async function getJSON(url) {
  const response = await fetch(url);
  // fetch does not throw on 404 or 403, so check the status ourselves.
  if (response.status === 404) throw new Error("User not found. Check the spelling.");
  if (response.status === 403 || response.status === 429) {
    throw new Error("GitHub request limit reached. Try again later.");
  }
  if (!response.ok) throw new Error("GitHub returned an error (" + response.status + ").");
  return response.json();
}

// GitHub sends at most 100 repos per page. We read up to 3 pages.
async function getRepos(username) {
  let repos = [];
  for (let page = 1; page <= 3; page++) {
    const batch = await getJSON(`${API}${username}/repos?per_page=100&page=${page}`);
    repos = repos.concat(batch);
    if (batch.length < 100) break;
  }
  return repos;
}

// ---------- drawing ----------
// textContent keeps text from GitHub from being run as HTML.
function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function showProfile(user) {
  $("avatar").src = user.avatar_url;
  $("avatar").alt = "Avatar of " + user.login;
  $("name").textContent = user.name || user.login;
  $("profileLink").textContent = "@" + user.login;
  $("profileLink").href = user.html_url;
  $("bio").textContent = user.bio || "No bio added.";
  $("followers").textContent = user.followers;
  $("repoCount").textContent = user.public_repos;
}

function showTopRepos(repos) {
  const top = [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, 6);

  $("repoList").replaceChildren(...top.map(repo => {
    const li = el("li");
    const link = el("a", repo.name);
    link.href = repo.html_url;
    link.target = "_blank";
    link.rel = "noopener";
    li.append(link, el("small", `★ ${repo.stargazers_count} · ${repo.language || "No language"}`));
    return li;
  }));
  if (!top.length) $("repoList").append(el("li", "No public repositories."));
}

function showLanguages(repos) {
  const counts = {};
  repos.filter(r => !r.fork && r.language).forEach(r => {
    counts[r.language] = (counts[r.language] || 0) + 1;
  });

  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);

  $("langList").replaceChildren(...sorted.map(([language, count]) => {
    const percent = Math.round((count / total) * 100);
    const li = el("li");
    const track = el("div", "", "track");
    const fill = el("div", "", "fill");
    fill.style.width = percent + "%";
    track.append(fill);
    li.append(el("span", language), track, el("span", percent + "%"));
    return li;
  }));
  if (!total) $("langList").append(el("li", "No data"));
}

// ---------- search ----------
function setStatus(message, isError = false) {
  $("status").textContent = message;
  $("status").className = isError ? "error" : "";
}

$("searchForm").onsubmit = async event => {
  event.preventDefault();
  const username = encodeURIComponent($("username").value.trim().replace(/^@/, ""));
  if (!username) return setStatus("Enter a username.", true);

  $("result").hidden = true;
  $("searchBtn").disabled = true; // stops a second search while one is running
  setStatus("Loading...");

  try {
    const user = await getJSON(API + username);
    const repos = await getRepos(username);
    showProfile(user);
    showTopRepos(repos);
    showLanguages(repos);
    $("result").hidden = false;
    setStatus("");
  } catch (error) {
    // A TypeError from fetch means the request never reached GitHub.
    setStatus(error instanceof TypeError ? "Network problem. Check your internet." : error.message, true);
  } finally {
    $("searchBtn").disabled = false;
  }
};
