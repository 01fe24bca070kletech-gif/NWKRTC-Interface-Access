import { createContext, useContext, useEffect, useState } from "react";

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";

import { ref, get } from "firebase/database";

import { auth, db } from "../firebase.js";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function toEmail(id, role) {
  return `${id.trim().toLowerCase()}@${role}.nwkrtc.app`;
}

export function AuthProvider({ children }) {

  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {

    if (!auth || !db) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (u) => {

      try {

        if (u) {

          console.log("Authenticated UID:", u.uid);

          const snapshot = await get(
            ref(db, `users/${u.uid}`)
          );

          if (snapshot.exists()) {

            const data = snapshot.val();

            console.log("Admin profile:", data);

            setProfile(data);

          } else {

            console.error(
              "No profile found at users/" + u.uid
            );

            setProfile(null);
          }

        } else {

          setProfile(null);
        }

        setUser(u);

      } catch (error) {

        console.error("Auth profile error:", error);

        setProfile(null);
        setUser(u);

      } finally {

        setLoading(false);
      }

    });

    return unsubscribe;

  }, []);

  async function login(id, password, role) {

    if (!auth || !db) {
      throw new Error("Firebase is not configured.");
    }

    try {

      const email = toEmail(id, role);

      console.log("Logging in:", email);

      const credential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      const snapshot = await get(
        ref(db, `users/${credential.user.uid}`)
      );

      if (!snapshot.exists()) {
        await signOut(auth);
        throw new Error(
          "User profile not found in Realtime Database. Check the UID and database path."
        );
      }

      const data = snapshot.val();

      if (data.role !== role) {
        await signOut(auth);
        throw new Error("Incorrect account role.");
      }

      setUser(credential.user);
      setProfile(data);

      console.log("Login successful:", data);

      return data;

    } catch (error) {

      console.error("Login error:", error);

      throw error;
    }
  }

  async function logout() {

    setProfile(null);

    if (auth) {
      await signOut(auth);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
