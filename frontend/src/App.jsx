import React from "react";
import { Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import Events from "./components/Events";
import Schedule from "./components/Schedule";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import ScrollToTop from "./components/ScrollToTop";
import Merch from "./components/merch";
export default function App() {
  return (
    <>
      <ScrollToTop />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/events" element={<Events />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/merch" element={<Merch />} />
      </Routes>
    </>
  );
}
