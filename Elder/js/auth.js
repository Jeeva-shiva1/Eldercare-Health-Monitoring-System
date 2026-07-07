var BASE_URL = window.BASE_URL || "http://127.0.0.1:5001";

// ================= REGISTER =================
async function registerUser(name, email, password, role, familyGroupName) {

    try {

        const response = await fetch(`${BASE_URL}/api/users/register`, {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                name,
                email,
                password,
                role,
                familyGroupName
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || data.message || "Registration failed");
        }

        // Save auth data
        sessionStorage.setItem("authToken", data.token);
        sessionStorage.setItem("userId", data.user.id);
        sessionStorage.setItem("userName", data.user.name);
        sessionStorage.setItem("userRole", data.user.role);
        sessionStorage.setItem("familyGroupId", data.user.familyGroupId);

        return data;

    } catch (error) {

        console.error("Registration Error:", error);
        throw error;
    }
}

// ================= LOGIN =================
async function loginUser(email, password) {

    try {

        const response = await fetch(`${BASE_URL}/api/users/login`, {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || data.message || "Login failed");
        }

        // Save auth data
        sessionStorage.setItem("authToken", data.token);
        sessionStorage.setItem("userId", data.user.id);
        sessionStorage.setItem("userName", data.user.name);
        sessionStorage.setItem("userRole", data.user.role);
        sessionStorage.setItem("familyGroupId", data.user.familyGroupId);

        return data;

    } catch (error) {

        console.error("Login Error:", error);
        throw error;
    }
}

// ================= LOGOUT =================
function logoutUser() {

    sessionStorage.removeItem("authToken");
    sessionStorage.removeItem("userId");
    sessionStorage.removeItem("userName");
    sessionStorage.removeItem("userRole");
    sessionStorage.removeItem("familyGroupId");

    window.location.href = "index.html";
}

// ================= HELPERS =================
function getToken() {
    return sessionStorage.getItem("authToken");
}

function getUserRole() {
    return sessionStorage.getItem("userRole");
}

function getFamilyGroupId() {
    return sessionStorage.getItem("familyGroupId");
}

function isLoggedIn() {
    return !!sessionStorage.getItem("authToken");
}