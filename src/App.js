import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Header from "./components/Header";
import ChatBot from "./components/ChatBot";
import Home from "./pages/Home";
import BookViewer from "./pages/BookViewer";
import Editor from "./pages/Editor";
import { ThemeProvider } from "./context/ThemeContext";
import "./App.css";

function App() {
  return (
    <ThemeProvider>
      <Router>
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
          <Header />
          <main className="container mx-auto px-4 py-8">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/editor" element={<Editor />} />
              <Route path="/book/:id" element={<BookViewer />} />
            </Routes>
          </main>
          <ChatBot />
        </div>
      </Router>
    </ThemeProvider>
  );
}

export default App;
