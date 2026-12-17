# FlowForge – AI-Powered Flowchart Builder

FlowForge is an intelligent, web-based flowchart builder that helps users transform ideas and written descriptions into structured visual diagrams. It combines AI-powered diagram generation with an interactive editor and collaboration features.

## Features

- **AI Diagram Generation:** Generate flowcharts from text descriptions.
- **Interactive Diagram Editor:** Create, edit, connect, and organize diagram nodes.
- **AI Diagram Assistant:** Get suggestions and improvements for diagrams.
- **AI Review:** Analyze diagrams and receive improvement recommendations.
- **Project Management:** Organize diagrams using folders.
- **Collaboration:** Invite collaborators to work on diagrams.
- **Comments and Discussions:** Add comments, reply to discussions, and resolve threads.
- **Notifications:** Receive updates about comments, mentions, and collaboration invitations.
- **Version History:** Save diagram versions and restore previous snapshots.
- **Templates:** Start creating diagrams using predefined templates.
- **Analytics:** View diagram activity and workspace statistics.
- **Authentication:** Secure user authentication and protected workspace access.

## Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- Tailwind CSS / CSS
- Lucide React
- React Router

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT Authentication

### AI Integration
- AI-powered diagram generation and assistance.

## Project Structure

```text
FlowForge/
│
├── frontend/
│   ├── src/
│   ├── public/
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

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Rahul-prog839/FlowForge.git
cd FlowForge
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory and configure your environment variables:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
CLIENT_URL=http://localhost:5173
```

Add any additional AI service credentials required by your backend.

Start the backend:

```bash
npm run dev
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

### 4. Access the Application

Frontend: http://localhost:5173

Backend: http://localhost:5000

Backend health check: http://localhost:5000/api/health

## Security

- Environment variables are used for sensitive credentials.
- Authentication is handled using JWT.
- Protected API routes restrict unauthorized access.
- Never commit `.env` files or API secrets to GitHub.

## Future Enhancements

- Real-time collaborative diagram editing.
- Advanced AI-powered diagram recommendations.
- Additional diagram export formats.
- Enhanced collaboration and team management.

## Author

**FlowForge**

AI-Powered Flowchart Builder
