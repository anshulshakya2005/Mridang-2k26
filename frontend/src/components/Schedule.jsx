import React from "react";
import Navbar from "../components/Navbar";
import "./Schedule.css";
import Footer from "../components/Footer";
const scheduleData = [
  {
    month: "SEPTEMBER",
    date: "30",
    day: "DAY-1",
    events: [
      {
        time: "15:30",
        name: "INAUGURATION",
      },
      {
        time: "17:00",
        name: "FLASH MOB",
      },
      {
        time: "17:30",
        name: "REVEALING CEREMONY",
      },
      {
        time: "18:00",
        name: "QAWALI",
      },
      {
        time: "20:30",
        name: "BATTLE OF BANDS",
      },
      {
        time: "20:30",
        name: "BATTLE OF BANDS",
      },
    ],
  },

  {
    month: "OCTOBER",
    date: "01",
    day: "DAY-2",
    events: [
      {
        time: "15:30",
        name: "INAUGURATION",
      },
      {
        time: "17:00",
        name: "FLASH MOB",
      },
      {
        time: "17:30",
        name: "REVEALING CEREMONY",
      },
      {
        time: "18:00",
        name: "QAWALI",
      },
      {
        time: "20:30",
        name: "BATTLE OF BANDS",
      },
    ],
  },

  {
    month: "OCTOBER",
    date: "02",
    day: "DAY-3",
    events: [
      {
        time: "15:30",
        name: "INAUGURATION",
      },
      {
        time: "17:00",
        name: "FLASH MOB",
      },
      {
        time: "17:30",
        name: "REVEALING CEREMONY",
      },
      {
        time: "18:00",
        name: "QAWALI",
      },
      {
        time: "20:30",
        name: "BATTLE OF BANDS",
      },
      {
        time: "20:30",
        name: "BATTLE OF BANDS",
      },
      {
        time: "20:30",
        name: "BATTLE OF BANDS",
      },
    ],
  },

  {
    month: "OCTOBER",
    date: "03",
    day: "DAY-4",
    events: [
      {
        time: "15:30",
        name: "INAUGURATION",
      },
      {
        time: "17:00",
        name: "FLASH MOB",
      },
      {
        time: "17:30",
        name: "REVEALING CEREMONY",
      },
      {
        time: "18:00",
        name: "QAWALI",
      },
      {
        time: "20:30",
        name: "BATTLE OF BANDS",
      },
      {
        time: "20:30",
        name: "BATTLE OF BANDS",
      },
    ],
  },
];

function ScheduleCard({ day }) {
  return (
 <div className="schedule-card">

  <div className="schedule-day-watermark" aria-hidden="true">
    {day.day.split("").map((letter, index) => (
      <span key={index}>{letter}</span>
    ))}
  </div>
      <div className="schedule-date-section">
        <p className="schedule-month">{day.month}</p>

        <h2 className="schedule-date">{day.date}</h2>
      </div>

      <div className="schedule-divider"></div>

      <div className="schedule-events">
        {day.events.map((event, index) => (
          <div className="schedule-event" key={index}>
            <p className="schedule-time">{event.time}</p>

            <p className="schedule-event-name">
              {event.name}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Schedule() {
  return (
    <>
      <Navbar />

      <main className="schedule-page">
        <div className="schedule-container">
          {scheduleData.map((day, index) => (
            <ScheduleCard
              day={day}
              key={`${day.month}-${day.date}-${index}`}
            />
          ))}
        </div>
      </main>
      {/* No countdown in the mobile footer — it belongs on the landing page. */}
      <Footer showCountdown={false} />
    </>
  );
}

export default Schedule;