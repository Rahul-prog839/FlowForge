# FlowForge – AI-Powered Flowchart Builder

**Turn ideas into structured visual workflows.**

FlowForge is an AI-powered, web-based flowchart builder that transforms natural-language descriptions into structured diagrams. It provides an interactive workspace where users can create, edit, organize, review, and collaborate on visual workflows.

## Key Features

### AI-Powered Diagram Creation
- Generate flowcharts from natural-language descriptions.
- Get AI-powered suggestions for improving diagrams.
- Review diagrams and receive recommendations.

### Interactive Diagram Editor
- Create and customize diagram nodes.
- Connect nodes to represent processes and workflows.
- Organize and edit diagrams in an interactive workspace.

### Workspace and Project Management
- Organize diagrams into projects and folders.
- Access predefined diagram templates.
- Manage workspace activity and analytics.

### Collaboration
- Invite collaborators to work on diagrams.
- Add comments and participate in discussions.
- Track notifications and collaboration activity.

### Version Management
- Maintain diagram version history.
- Review previous versions.
- Restore earlier diagram snapshots.

### Authentication and Security
- User authentication and protected routes.
- JWT-based authentication.
- Secure configuration using environment variables.
- Password recovery through email verification.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript |
| Styling | CSS, Tailwind CSS |
| UI Icons | Lucide React |
| Routing | React Router |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, Firebase Authentication |
| AI Integration | Google Gemini |
| Email | Nodemailer |

## Project Architecture

```text
FlowForge/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── data/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   └── package.json
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── realtime/
│   └── package.json
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB Atlas account or local MongoDB instance
- Required AI service credentials
- Firebase project credentials, if using Firebase authentication

### 1. Clone the Repository

```bash
git clone https://github.com/Rahul-prog839/FlowForge.git
cd FlowForge
```

### 2. Install Dependencies

```bash
npm install
npm run install:all
```

### 3. Configure the Backend

Create `backend/.env`:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
CLIENT_URL=http://localhost:5173
FRONTEND_URL=http://localhost:5173
```

Add the remaining credentials required by your backend, including AI, Firebase, and SMTP configuration.

### 4. Configure the Frontend

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

### 5. Run the Application

From the project root:

```bash
npm run dev
```

Alternatively, run the frontend and backend independently:

**Backend**
```bash
cd backend
npm run dev
```

**Frontend**
```bash
cd frontend
npm run dev
```

### 6. Access FlowForge

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- API Health Check: http://localhost:5000/api/health

## Security

- Sensitive credentials are stored in environment variables.
- JWT authentication protects secured API endpoints.
- Passwords are securely hashed.
- Password recovery uses time-limited reset tokens.
- Environment files and secrets must never be committed to GitHub.

## Future Enhancements

- More advanced AI diagram recommendations.
- Additional diagram export formats.
- Enhanced real-time collaborative editing.
- Expanded workflow automation capabilities.

## Author

**FlowForge**

*AI-Powered Flowchart Builder*

GitHub: https://github.com/Rahul-prog839/FlowForge
