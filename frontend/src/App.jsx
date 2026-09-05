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
import ComingSoon from "./components/ComingSoon";
import { featureFlags } from "./lib/featureFlags";
import Team from "./components/team";
export default function App() {
  return (
    <>
      <ScrollToTop />

      <Routes>
        <Route path="/" element={<HomePage />} />

        <Route
          path="/events"
          element={featureFlags.events ? <Events /> : <ComingSoon sectionName="Events" />}
        />
        <Route
          path="/schedule"
          element={featureFlags.schedule ? <Schedule /> : <ComingSoon sectionName="Schedule" />}
        />
        <Route
          path="/signup"
          element={featureFlags.signup ? <Signup /> : <ComingSoon sectionName="Sign Up" />}
        />
        <Route
          path="/login"
          element={featureFlags.login ? <Login /> : <ComingSoon sectionName="Login" />}
        />
        <Route
          path="/merch"
          element={featureFlags.merch ? <Merch /> : <ComingSoon sectionName="Merch" />}
        />
        <Route
          path="/campus-ambassador/apply"
          element={
            featureFlags.campusAmbassador
              ? <CampusAmbassadorApplication />
              : <ComingSoon sectionName="Campus Ambassador" />
          }
        />
        <Route
          path="/campus-ambassador"
          element={
            featureFlags.campusAmbassador
              ? <CampusPortal />
              : <ComingSoon sectionName="Campus Ambassador" />
          }
        />

        {/* The dashboard renders its own shell - no site navbar or
            footer - so it sits alongside the public routes rather than
            inside a shared layout. */}
        <Route path="/admin" element={<AdminApp />} />

        <Route
          path="/accommodation"
          element={
            featureFlags.accommodation
              ? <Passes />
              : <ComingSoon sectionName="Accommodation" />
          }
        />
        <Route
          path="/sponsors"
          element={featureFlags.sponsors ? <Sponsors /> : <ComingSoon sectionName="Sponsors" />}
        />
        <Route 
          path="/teams" 
          element={featureFlags.teams ? <Team /> : <ComingSoon sectionName="Teams" />} 
        />
      </Routes>
    </>
  );
}
