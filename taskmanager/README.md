# ✅ TaskFlow — Task Management Application
**Thiranex Internship — Task 2**

Full-stack task management app with authentication, CRUD, real-time updates & responsive design.

---

## 🚀 Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Setup database (MySQL Workbench)
```sql
source config/schema.sql
```
Or run the schema.sql file in MySQL Workbench.

### 3. Configure .env
The `.env` file is already set with your password. Just verify:
```
DB_PASSWORD=tanuja@1908
```

### 4. Start server
```bash
npm run dev
```
Visit: **http://localhost:4000**

---

## ✨ Features
- ✅ Register & Login with JWT auth
- ✅ Create, Read, Update, Delete tasks
- ✅ Kanban board (To Do / In Progress / Done)
- ✅ Priority levels (High / Medium / Low)
- ✅ Due dates with overdue detection
- ✅ Real-time updates with Socket.io
- ✅ Search & filter tasks
- ✅ Stats dashboard
- ✅ Fully responsive (mobile + desktop)

---

## 🛠️ Tech Stack
- **Frontend** — HTML5, CSS3, Vanilla JavaScript
- **Backend** — Node.js, Express.js
- **Database** — MySQL
- **Auth** — JWT + bcryptjs
- **Real-time** — Socket.io
