from auth import hash_password, Role

# --- IN-MEMORY USER STORE ---
# In production this would be a database
USERS_DB = {
    "admin": {
        "username": "admin",
        "password": hash_password("admin123"),
        "role": Role.ADMIN,
    },
    "editor": {
        "username": "editor",
        "password": hash_password("editor123"),
        "role": Role.EDITOR,
    },
    "viewer": {
        "username": "viewer",
        "password": hash_password("viewer123"),
        "role": Role.VIEWER,
    },
}

def get_user(username: str):
    return USERS_DB.get(username)

def create_user(username: str, password: str, role: str):
    if username in USERS_DB:
        return None
    USERS_DB[username] = {
        "username": username,
        "password": hash_password(password),
        "role": role,
    }
    return USERS_DB[username]