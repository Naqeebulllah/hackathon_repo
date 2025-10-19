import React, { useState } from "react";
import { auth, db } from "./firebase";
import { doc, collection, addDoc } from "firebase/firestore";
// import styles from "./styles/createpitch.module.css";

const CreatePitch = () => {
  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");

  const handleSavePitch = async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user) return alert("Please login first!");

    try {
      const userRef = doc(db, "users", user.uid);
      const pitchRef = collection(userRef, "pitches");
      await addDoc(pitchRef, {
        title,
        tagline,
        description,
        createdAt: new Date(),
      });
      alert("Pitch saved successfully!");
      setTitle("");
      setTagline("");
      setDescription("");
    } catch (err) {
      alert("Error saving pitch: " + err.message);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.box}>
        <h2 className={styles.title}>Create Pitch</h2>
        <form onSubmit={handleSavePitch} className={styles.form}>
          <input
            type="text"
            placeholder="Pitch Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className={styles.input}
          />
          <input
            type="text"
            placeholder="Tagline"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            required
            className={styles.input}
          />
          <textarea
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            className={styles.textarea}
          ></textarea>
          <button type="submit" className={styles.button}>
            Save Pitch
          </button>
        </form>
      </div>
    </div>
  );
};

export default CreatePitch;
