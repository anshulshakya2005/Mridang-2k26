import { Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import Events from "./components/Events";
import Schedule from "./components/Schedule";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import ScrollToTop from "./components/ScrollToTop";
import Passes from "./components/pass";
import Merch from "./components/merch";
import AdminApp from "./pages/admin/AdminApp";
import CampusAmbassadorApplication from "./pages/CampusAmbassadorApplication";
import CampusPortal from "./pages/CampusPortal";
import Sponsors from "./components/Sponsors";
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
        <Route path="/campus-ambassador/apply" element={<CampusAmbassadorApplication />} />
        <Route path="/campus-ambassador" element={<CampusPortal />} />

        {/* The dashboard renders its own shell - no site navbar or
            footer - so it sits alongside the public routes rather than
            inside a shared layout. */}
        <Route path="/admin" element={<AdminApp />} />
        <Route path="/accommodation" element={<Passes />} />
        <Route path="/sponsors" element={<Sponsors/>}/>
      </Routes>
    </>
  );
}
