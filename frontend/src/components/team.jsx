import React from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";

import "./team.css";

// ======================================================
// ASSETS
// Replace these paths with your actual image filenames
// ======================================================

import campusImage from "../assets/team/iiitu-campus.png";

// Faculty
import faculty1 from "../assets/team/student.jpg";
import faculty2 from "../assets/team/student.jpg";
import faculty3 from "../assets/team/student.jpg";
import faculty4 from "../assets/team/student.jpg";
import faculty5 from "../assets/team/student.jpg";

// Coordinators
import coordinator1 from "../assets/team/student.jpg";
import coordinator2 from "../assets/team/student.jpg";
import coordinator3 from "../assets/team/student.jpg";
import coordinator4 from "../assets/team/student.jpg";
import coordinator5 from "../assets/team/student.jpg";

// Temporary student image
// You can later replace each student with his/her own image.
import studentImage from "../assets/team/student.jpg";


// ======================================================
// FACULTY DATA
// ======================================================

const facultyMembers = [
  {
    id: 1,
    name: "Dr. Sanjit",
    designation: "SW, IIITU",
    image: faculty1,
  },
  {
    id: 2,
    name: "Dr. Naveen",
    designation: "HOD, IIITU",
    image: faculty2,
  },
  {
    id: 3,
    name: "Proff Manish Gaur",
    designation: "Director, IIITU",
    image: faculty3,
    featured: true,
  },
  {
    id: 4,
    name: "Proff Manish Gaur",
    designation: "Director, IIITU",
    image: faculty4,
  },
  {
    id: 5,
    name: "Proff Manish Gaur",
    designation: "Director, IIITU",
    image: faculty5,
  },
];


// ======================================================
// STUDENT COORDINATORS
// ======================================================

const coordinators = [
  {
    id: 1,
    name: "Chirag",
    team: "EPMOC",
    image: coordinator1,
  },
  {
    id: 2,
    name: "Jashan",
    team: "SARGAM",
    image: coordinator2,
  },
  {
    id: 3,
    name: "Kalash",
    team: "PICXCEL",
    image: coordinator3,
  },
  {
    id: 4,
    name: "Shiven",
    team: "DILDAAR",
    image: coordinator4,
  },
  {
    id: 5,
    name: "Vinit",
    team: "EUNOIA",
    image: coordinator5,
  },
];


// ======================================================
// STUDENT TEAM
//
// positionClass controls where the member appears
// on the football field.
//
// Replace name/image later with actual team members.
// ======================================================

const studentTeam = [
  // ---------- Goalkeeper / Top ----------
  {
    id: 1,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-top",
  },

  // ---------- Row 2: 3 players ----------
  {
    id: 2,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row2-1",
  },
  {
    id: 3,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row2-2",
  },
  {
    id: 4,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row2-3",
  },

  // ---------- Row 3: 4 players ----------
  {
    id: 5,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row3-1",
  },
  {
    id: 6,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row3-2",
  },
  {
    id: 7,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row3-3",
  },
  {
    id: 8,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row3-4",
  },

  // ---------- Row 4: 3 players (missing in old code) ----------
  {
    id: 9,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-upper-mid-1",
  },
  {
    id: 10,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-upper-mid-2",
  },
  {
    id: 11,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-upper-mid-3",
  },

  // ---------- Below centre: 2 players ----------
  {
    id: 12,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-mid-1",
  },
  {
    id: 13,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-mid-2",
  },

  // ---------- Lower row 1: 4 players ----------
  {
    id: 14,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row4-1",
  },
  {
    id: 15,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row4-2",
  },
  {
    id: 16,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row4-3",
  },
  {
    id: 17,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row4-4",
  },

  // ---------- Lower row 2: 4 players ----------
  {
    id: 18,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row5-1",
  },
  {
    id: 19,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row5-2",
  },
  {
    id: 20,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row5-3",
  },
  {
    id: 21,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-row5-4",
  },

  // ---------- Goalkeeper / Bottom ----------
  {
    id: 22,
    name: "Devansh Deval",
    image: studentImage,
    positionClass: "player-bottom",
  },
];


// ======================================================
// SIDE TEAM MEMBERS
// ======================================================

const sideMembersLeft = [
  { id: 101, name: "Deval", image: studentImage },
  { id: 102, name: "Deval", image: studentImage },
  { id: 103, name: "Deval", image: studentImage },
];

const sideMembersRight = [
  { id: 201, name: "Deval", image: studentImage },
  { id: 202, name: "Deval", image: studentImage },
  { id: 203, name: "Deval", image: studentImage },
];


// ======================================================
// PROFILE COMPONENT
// ======================================================

const ProfileCard = ({ image, name, subtitle, featured = false }) => {
  return (
    <div className={`about-profile-card ${featured ? "featured-faculty" : ""}`}>
      <div className="profile-image-stage">
        <div className="about-profile-image">
          <img src={image} alt={name} />
        </div>
      </div>

      <h3>{name}</h3>
      <p>{subtitle}</p>
    </div>
  );
};


// ======================================================
// FOOTBALL PLAYER COMPONENT
// ======================================================

const FootballPlayer = ({ image, name, className = "" }) => {
  return (
    <div className={`football-player ${className}`}>
      <div className="football-player-image">
        <img src={image} alt={name} />
      </div>

      <p>{name}</p>
    </div>
  );
};


// ======================================================
// MAIN COMPONENT
// ======================================================

const Team = () => {
  return (
    <div className="about-page">

      {/* Existing navbar */}
      <Navbar />

      <main className="about-main">

        {/* ==================================================
            ABOUT IIITU
        ================================================== */}

        <section className="about-intro" id="about">

          <div className="about-intro-content">

            <h1>ABOUT IIITU</h1>

            <p>
              Set in the hills of Himachal Pradesh, IIIT Una is a space where
              tech, creativity, culture, and a bunch of ambitious people come
              together. From building things that matter to creating moments
              that stay, IIIT Una is all about learning, experimenting, and
              doing things your own way.
            </p>

            <p>
              And then comes Mridang — IIIT Una&apos;s annual cultural fest,
              where the campus turns up a little louder. Music, dance, art,
              fashion, literature, chaos, creativity — everything finds its
              stage here. It&apos;s where our roots meet our vibe, traditions
              get a fresh spin, and everyone brings their own flavour. Mridang
              isn&apos;t just a fest. It&apos;s a whole mood.
            </p>

          </div>


          <div className="about-campus-image">
            <img src={campusImage} alt="IIIT Una Campus" />
          </div>

        </section>


        {/* ==================================================
            FACULTY
        ================================================== */}

        <section className="faculty-section">

          <h2 className="about-section-title">
            Our Faculty
          </h2>

          <div className="faculty-grid">

            {facultyMembers.map((member) => (
              <ProfileCard
                key={member.id}
                image={member.image}
                name={member.name}
                subtitle={member.designation}
                featured={member.featured}
              />
            ))}

          </div>

        </section>


        {/* ==================================================
            STUDENT COORDINATORS + STUDENT TEAM
        ================================================== */}

        <section className="team-community-section" id="teams">

          <div className="team-community-card">

            {/* STUDENT COORDINATORS */}
            <div className="coordinators-block">

              <h2 className="about-section-title">
                Student Coordinators
              </h2>

              <div className="coordinators-grid">

                {coordinators.map((member) => (
                  <ProfileCard
                    key={member.id}
                    image={member.image}
                    name={member.name}
                    subtitle={member.team}
                  />
                ))}

              </div>

            </div>


            {/* STUDENT TEAM */}
            <div className="student-team-block">

              <h2 className="about-section-title student-team-title">
                Student Team
              </h2>


              <div className="student-team-inner-card">

                <div className="football-layout">

                  {/* LEFT SIDE MEMBERS */}
                  <div className="side-team side-team-left">

                    {sideMembersLeft.map((member) => (
                      <FootballPlayer
                        key={member.id}
                        image={member.image}
                        name={member.name}
                      />
                    ))}

                  </div>


                  {/* FOOTBALL FIELD */}
                  <div className="football-field-wrapper">

                    <div className="football-field">

                      <div className="field-center-line" />
                      <div className="field-center-circle" />

                      <div className="top-penalty-box" />
                      <div className="top-goal-box" />

                      <div className="bottom-penalty-box" />
                      <div className="bottom-goal-box" />

                      {studentTeam.map((member) => (
                        <FootballPlayer
                          key={member.id}
                          image={member.image}
                          name={member.name}
                          className={member.positionClass}
                        />
                      ))}

                    </div>

                  </div>


                  {/* RIGHT SIDE MEMBERS */}
                  <div className="side-team side-team-right">

                    {sideMembersRight.map((member) => (
                      <FootballPlayer
                        key={member.id}
                        image={member.image}
                        name={member.name}
                      />
                    ))}

                  </div>

                </div>

              </div>


              <div className="team-ending-text">
                and many more who made this possible...
              </div>

            </div>

          </div>

        </section>

      </main>


      {/* Existing footer */}

      <Footer showCountdown={false} />

    </div>
  );
};

export default Team;