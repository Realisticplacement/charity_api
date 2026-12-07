
// Change this to the Django service URL when deploying the frontend.
const API_URL = "http://127.0.0.1:8000";
const LOGIN_ENDPOINT = "/account/login/";
const REGISTER_ENDPOINT = "/account/register/";
const REFRESH_ENDPOINT = "/account/refresh/";

let accessToken = localStorage.getItem("accessToken");

let programmes = [];


// ELEMENTS

const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const programmeForm = document.getElementById("programme-form");


// API REQUEST FUNCTION

async function refreshAccessToken() {
    const refreshToken = localStorage.getItem("refreshToken");

    if (!refreshToken) {
        return false;
    }

    const response = await fetch(`${API_URL}${REFRESH_ENDPOINT}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ refresh: refreshToken })
    });

    if (response.status === 401) {
        return false;
    }

    if (!response.ok) {
        throw new Error(`Token refresh failed with status ${response.status}.`);
    }

    const data = await response.json();
    if (!data.access) {
        throw new Error("The token refresh response did not contain an access token.");
    }

    accessToken = data.access;
    localStorage.setItem("accessToken", accessToken);
    return true;
}

async function apiRequest(endpoint, options = {}, retryWithRefresh = true) {

    const headers = {
        "Content-Type": "application/json",
        ...options.headers
    };

    if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers
    });

    if (response.status === 401 && endpoint !== LOGIN_ENDPOINT) {
        if (retryWithRefresh && await refreshAccessToken()) {
            return apiRequest(endpoint, options, false);
        }
        logout();
    }

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        const apiError = new Error(
            Object.values(error).flat().join(" ") || "Request failed"
        );
        apiError.status = response.status;
        throw apiError;
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}


// LOGIN

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    try {

        const response = await apiRequest(LOGIN_ENDPOINT, {
            method: "POST",
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        accessToken = response.access;

        localStorage.setItem("accessToken", response.access);
        localStorage.setItem("refreshToken", response.refresh);

        showDashboard();

        await loadProgrammes();

    } catch(error) {

        document.getElementById("login-message").textContent =
            error.message;

    }

});

document.getElementById("show-register").addEventListener("click", () => {
    loginForm.classList.add("hidden");
    registerForm.classList.remove("hidden");
});

document.getElementById("show-login").addEventListener("click", () => {
    registerForm.classList.add("hidden");
    loginForm.classList.remove("hidden");
});

registerForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document.getElementById("register-username").value;
    const email = document.getElementById("register-email").value;
    const password = document.getElementById("register-password").value;
    const message = document.getElementById("register-message");
    message.textContent = "";

    try {
        await apiRequest(REGISTER_ENDPOINT, {
            method: "POST",
            body: JSON.stringify({ username, email, password })
        });

        loginForm.reset();
        document.getElementById("username").value = username;
        document.getElementById("login-message").textContent =
            "Account created. Please log in.";
        registerForm.reset();
        registerForm.classList.add("hidden");
        loginForm.classList.remove("hidden");
    } catch (error) {
        message.textContent = error.message;
    }
});


// SHOW DASHBOARD

function showDashboard() {

    loginSection.classList.add("hidden");

    dashboardSection.classList.remove("hidden");

    showPage("dashboard-page");

}


// PAGE NAVIGATION

function showPage(pageId) {

    document.querySelectorAll(".main-content section").forEach(page => {
        page.classList.add("hidden");
    });

    document.getElementById(pageId).classList.remove("hidden");

}


// NAVIGATION EVENTS

document.getElementById("dashboard-link").addEventListener("click", event => {

    event.preventDefault();

    showPage("dashboard-page");

    loadProgrammes();

});

document.getElementById("programmes-link").addEventListener("click", event => {

    event.preventDefault();

    showPage("programmes-page");

    loadProgrammes();

});

document.getElementById("add-link").addEventListener("click", event => {

    event.preventDefault();

    resetForm();

    showPage("form-page");

});


// LOAD PROGRAMMES

async function loadProgrammes() {

    try {

        programmes = await apiRequest("/programmes/");

        displayProgrammes();

        updateStatistics();

    } catch(error) {

        console.error(error);

        if (error.status === 401) {
            document.getElementById("login-message").textContent =
                "Your session expired. Please log in again.";
            return;
        }

        const container = document.getElementById("programme-list");
        if (container) {
            container.textContent = error.message;
        }

    }

}


// DISPLAY PROGRAMMES

function displayProgrammes() {

    const container = document.getElementById("programme-list");

    container.innerHTML = "";

    programmes.forEach(programme => {

        const card = document.createElement("div");

        card.className = "programme-card";

        const title = document.createElement("h3");
        title.textContent = programme.title;

        const description = document.createElement("p");
        description.textContent = programme.description;

        const location = document.createElement("p");
        location.textContent = "Location: " + programme.location;

        const dates = document.createElement("p");
        dates.textContent =
            `${programme.start_date} - ${programme.end_date}`;

        const status = document.createElement("p");
        status.textContent = "Status: " + programme.status;

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";

        editButton.addEventListener("click", () => {
            editProgramme(programme);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";

        deleteButton.addEventListener("click", () => {
            deleteProgramme(programme.id);
        });

        card.append(
            title,
            description,
            location,
            dates,
            status,
            editButton,
            deleteButton
        );

        container.appendChild(card);

    });

}


// UPDATE DASHBOARD STATISTICS

function updateStatistics() {

    document.getElementById("total-programmes").textContent =
        programmes.length;

    document.getElementById("upcoming-programmes").textContent =
        programmes.filter(p => p.status === "upcoming").length;

    document.getElementById("ongoing-programmes").textContent =
        programmes.filter(p => p.status === "ongoing").length;

    document.getElementById("completed-programmes").textContent =
        programmes.filter(p => p.status === "completed").length;

}


// ADD OR UPDATE PROGRAMME

programmeForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const id = document.getElementById("programme-id").value;

    const data = {

        title: document.getElementById("title").value,

        description: document.getElementById("description").value,

        location: document.getElementById("location").value,

        start_date: document.getElementById("start-date").value,

        end_date: document.getElementById("end-date").value,

        status: document.getElementById("status").value

    };

    try {

        if (id) {

            await apiRequest(`/programmes/${id}/`, {
                method: "PUT",
                body: JSON.stringify(data)
            });

            alert("Programme updated successfully!");

        } else {

            await apiRequest("/programmes/", {
                method: "POST",
                body: JSON.stringify(data)
            });

            alert("Programme created successfully!");

        }

        resetForm();

        await loadProgrammes();

        showPage("programmes-page");

    } catch(error) {

        document.getElementById("form-message").textContent =
            error.message;

    }

});


// EDIT PROGRAMME

function editProgramme(programme) {

    document.getElementById("programme-id").value = programme.id;

    document.getElementById("title").value = programme.title;

    document.getElementById("description").value = programme.description;

    document.getElementById("location").value = programme.location;

    document.getElementById("start-date").value = programme.start_date;

    document.getElementById("end-date").value = programme.end_date;

    document.getElementById("status").value = programme.status;

    document.getElementById("form-title").textContent = "Edit Programme";

    showPage("form-page");

}


// DELETE PROGRAMME

async function deleteProgramme(id) {

    const confirmDelete = confirm(
        "Are you sure you want to delete this programme?"
    );

    if (!confirmDelete) return;

    try {

        await apiRequest(`/programmes/${id}/`, {
            method: "DELETE"
        });

        alert("Programme deleted successfully!");

        await loadProgrammes();

    } catch(error) {

        alert(error.message);

    }

}


// RESET FORM

function resetForm() {

    programmeForm.reset();

    document.getElementById("programme-id").value = "";

    document.getElementById("form-title").textContent =
        "Add New Programme";

    document.getElementById("form-message").textContent = "";

}


// LOGOUT

function logout() {

    localStorage.removeItem("accessToken");

    localStorage.removeItem("refreshToken");

    accessToken = null;

    programmes = [];

    dashboardSection.classList.add("hidden");

    loginSection.classList.remove("hidden");

}


// LOGOUT BUTTON

document.getElementById("logout-btn").addEventListener("click", logout);


// CHECK LOGIN WHEN PAGE LOADS

if (accessToken) {

    showDashboard();

    loadProgrammes();

}
