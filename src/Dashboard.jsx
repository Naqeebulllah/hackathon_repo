import React, { useEffect, useState } from "react";
import { signOut, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "./firebase";
import {
  doc,
  getDoc,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  deleteDoc,
  updateDoc,
} from "firebase/firestore";
import styles from "./dashboard.module.css";
import logo from "../public/1.png";

const Dashboard = () => {   
  const [userData, setUserData] = useState(null);
  const [idea, setIdea] = useState("");
  const [generatedPitch, setGeneratedPitch] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [currentChatId, setCurrentChatId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const OPENROUTER_API_KEY = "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";

  // 🔹 User Info + Pitch History
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const docRef = doc(db, "users", user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setUserData(docSnap.data());
            await fetchPitchHistory(user.uid);
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
          setError("Failed to load user data");
        }
      } else {
        window.location.href = "/login";
      }
    });
    return () => unsubscribe();
  }, []);

  // 🔹 Fetch Pitch History
  const fetchPitchHistory = async (uid) => {
    try {
      const pitchesRef = collection(db, "users", uid, "pitches");
      const q = query(pitchesRef, orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      const data = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setHistory(data);
    } catch (error) {
      console.error("Error fetching pitch history:", error);
      setError("Failed to load pitch history");
    }
  };

  // 🔹 Delete Single Chat
  const handleDeleteChat = async (chatId, chatIdea, event) => {
    event.stopPropagation();
    
    if (!window.confirm(`Are you sure you want to delete this chat?\n"${chatIdea.slice(0, 30)}..."`)) {
      return;
    }

    setDeletingId(chatId);
    
    try {
      const user = auth.currentUser;
      if (user) {
        const chatDocRef = doc(db, "users", user.uid, "pitches", chatId);
        await deleteDoc(chatDocRef);
        
        setHistory(prev => prev.filter(item => item.id !== chatId));
        
        if (currentChatId === chatId) {
          setIdea("");
          setGeneratedPitch("");
          setCurrentChatId(null);
        }
        
        alert("Chat deleted successfully!");
      }
    } catch (error) {
      console.error("Error deleting chat:", error);
      alert("Error deleting chat: " + error.message);
    } finally {
      setDeletingId(null);
    }
  };

  // 🔹 Delete All Chats
  const handleDeleteAllChats = async () => {
    if (history.length === 0) {
      alert("No chats to delete!");
      return;
    }

    if (!window.confirm(`Are you sure you want to delete ALL ${history.length} chats? This action cannot be undone!`)) {
      return;
    }

    setLoading(true);
    
    try {
      const user = auth.currentUser;
      if (user) {
        const pitchesRef = collection(db, "users", user.uid, "pitches");
        const querySnapshot = await getDocs(pitchesRef);
        
        const deletePromises = querySnapshot.docs.map(doc => 
          deleteDoc(doc.ref)
        );
        
        await Promise.all(deletePromises);
        
        setHistory([]);
        setIdea("");
        setGeneratedPitch("");
        setCurrentChatId(null);
        
        alert("All chats deleted successfully!");
      }
    } catch (error) {
      console.error("Error deleting all chats:", error);
      alert("Error deleting all chats: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // 🔹 Logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
      alert("Logged out successfully!");
      window.location.href = "/login";
    } catch (error) {
      console.error("Logout error:", error);
      alert("Error during logout");
    }
  };

  // 🔹 Generate Pitch - UPDATED: Current chat mein update karega
  const handleGeneratePitch = async () => {
    if (!idea.trim()) {
      alert("Please enter your startup idea first!");
      return;
    }

    setLoading(true);
    setError("");
    setGeneratedPitch("");

    try {
      if (!OPENROUTER_API_KEY || OPENROUTER_API_KEY.includes("your-api-key")) {
        throw new Error("API key not configured. Please add your OpenRouter API key to the component.");
      }

      const prompt = `
      You are a professional startup pitching assistant.
      Based on this idea: "${idea}"
      Generate:
      1. A creative startup name
      2. A short tagline
      3. A 3-line elevator pitch in a friendly, persuasive tone.
      
      Format your response clearly with headings.
      Make it compelling and professional.
      `;

      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
          "HTTP-Referer": window.location.origin || "http://localhost:3000",
          "X-Title": "PitchCraft",
        },
        body: JSON.stringify({
          model: "openai/gpt-3.5-turbo",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 500,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error?.message || `API error: ${response.status}`);
      }

      const data = await response.json();
      
      if (!data.choices || !data.choices[0]) {
        throw new Error("Invalid response format from AI service");
      }

      const aiText = data.choices[0]?.message?.content || "No response received from AI.";
      setGeneratedPitch(aiText);

      // ✅ Save/Update pitch to Firestore
      const user = auth.currentUser;
      if (user) {
        try {
          if (currentChatId) {
            // 🔹 UPDATE EXISTING CHAT
            const chatDocRef = doc(db, "users", user.uid, "pitches", currentChatId);
            await updateDoc(chatDocRef, {
              idea: idea.trim(),
              pitch: aiText,
              updatedAt: new Date(),
            });
          } else {
            // 🔹 CREATE NEW CHAT (only when no current chat)
            const pitchRef = collection(db, "users", user.uid, "pitches");
            const docRef = await addDoc(pitchRef, {
              idea: idea.trim(),
              pitch: aiText,
              createdAt: new Date(),
            });
            setCurrentChatId(docRef.id);
          }
          
          await fetchPitchHistory(user.uid);
        } catch (firestoreError) {
          console.error("Firestore save error:", firestoreError);
          setError("Pitch generated but failed to save history");
        }
      }
    } catch (error) {
      console.error("API Error:", error);
      setError("Error generating pitch: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // 🔹 New Chat - ONLY THIS CREATES A NEW CHAT SESSION
  const handleNewChat = () => {
    setIdea("");
    setGeneratedPitch("");
    setError("");
    setCurrentChatId(null);
  };

  // 🔹 Click History - LOADS EXISTING CHAT, SETS AS CURRENT
  const handleHistoryClick = (item) => {
    setIdea(item.idea);
    setGeneratedPitch(item.pitch);
    setError("");
    setCurrentChatId(item.id); // 🔹 Set as current chat
  };

  return (
    <div className={styles.dashboard}>
      {/* Sidebar */}
      <div className={styles.sidebar}>
        <div className={styles.sidebarTop}>
          <div className={styles.historyHeader}>
            <h3 className={styles.historyTitle}>Chat History</h3>
            {history.length > 0 && (
              <button 
                className={styles.deleteAllBtn}
                onClick={handleDeleteAllChats}
                disabled={loading}
                title="Delete all chats"
              >
                🗑️ All
              </button>
            )}
          </div>

          <div className={styles.historyList}>
            {history.length > 0 ? (
              history.map((item) => (
                <div
                  key={item.id}
                  className={`${styles.historyItem} ${
                    currentChatId === item.id ? styles.activeChat : ""
                  }`}
                  onClick={() => handleHistoryClick(item)}
                >
                  <div className={styles.historyContent}>
                    <span className={styles.ideaText}>💡 {item.idea.slice(0, 25)}...</span>
                    <button
                      className={styles.deleteBtn}
                      onClick={(e) => handleDeleteChat(item.id, item.idea, e)}
                      disabled={deletingId === item.id}
                      title="Delete this chat"
                    >
                      {deletingId === item.id ? "⏳" : "❌"}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className={styles.noHistory}>No previous chats</p>
            )}
          </div>

          <button 
            className={styles.newChat} 
            onClick={handleNewChat}
            disabled={loading}
          >
            + New Chat
          </button>
        </div>

        <div className={styles.logoContainer}>
          <img src={logo} alt="PitchCraft Logo" className={styles.logo} />
        </div>

        <button 
          className={styles.logout} 
          onClick={handleLogout}
          disabled={loading}
        >
          Logout
        </button>
      </div>

      {/* Main Content */}
      <div className={styles.main}>
        <img src={logo} alt="PitchCraft Logo" className={styles.mainLogo} />
        
        {userData ? (
          <>
            <h2 className={styles.title}>
              Welcome, <span>{userData.email}</span> 🚀
            </h2>
            <p className={styles.subtitle}>Your AI Startup Partner</p>

            {/* 🔹 Enhanced Chat Status */}
            {currentChatId ? (
              <div className={styles.chatStatus}>
                <span>📁 Editing existing chat</span>
                <button 
                  className={styles.newChatSmall}
                  onClick={handleNewChat}
                  disabled={loading}
                >
                  Start New Chat
                </button>
              </div>
            ) : (
              <p className={styles.chatStatus}>✨ New chat session</p>
            )}

            {error && (
              <div className={styles.error}>
                {error}
              </div>
            )}

            <div className={styles.inputSection}>
              <textarea
                placeholder="Describe your startup idea..."
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                className={styles.input}
                rows="5"
                disabled={loading}
              />
              <button
                className={styles.button}
                onClick={handleGeneratePitch}
                disabled={loading || !idea.trim()}
              >
                {loading ? "Generating..." : 
                  currentChatId ? "Update Pitch" : "Generate AI Pitch"}
              </button>
            </div>

            {generatedPitch && (
              <div className={styles.pitchBox}>
                <h3>Your AI Generated Pitch 💡</h3>
                <pre className={styles.pitchText}>{generatedPitch}</pre>
                {currentChatId && (
                  <p className={styles.updateNote}>This chat has been updated in your history</p>
                )}
              </div>
            )}
          </>
        ) : (
          <p>Loading user data...</p>
        )}
      </div>
    </div>
  );
};

export default Dashboard;