import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Signup from "./signup";
import Login from "./Login";
import Dashboard from "./Dashboard";
import CreatePitch from "./createpitch";

const App = () => {
  return (
    <Router>
      <Routes>
        {/* Default route redirects to signup */}
        <Route path="/" element={<Navigate to="/signup" replace />} />

        {/* Auth routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Protected routes */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/createpitch" element={<CreatePitch />} />

        {/* Catch-all route */}
        <Route path="*" element={<div>404 - Page Not Found</div>} />
      </Routes>
    </Router>
  );
};

export default App;
