import React from "react";
import { Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import Events from "./components/Events";
import Schedule from "./components/Schedule";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/events" element={<Events />} />
      <Route path="/schedule" element={<Schedule />} />
    </Routes>
  );
}
