import Navbar from "../components/Navbar";
import "./Schedule.css";
import Footer from "../components/Footer";

/* Only the start time is shown. The source schedule gives ranges, but the
   card has one narrow line per slot, so end times are dropped. */
const scheduleData = [
  {
    month: "SEPTEMBER",
    date: "30",
    day: "DAY-1",
    events: [
      {
        time: "5:00 PM",
        name: "MRIDANG INAUGURATION",
      },
      {
        time: "5:15 PM",
        name: "FLASH MOB",
      },
      {
        time: "5:30 PM",
        name: "REVEALING CEREMONY",
      },
      {
        time: "6:00 PM",
        name: "QAWWALI",
      },
      {
        time: "7:30 PM",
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
        time: "10:00 AM",
        name: "ART EXHIBITION",
      },
      // {
      //   time: "10:00 AM",
      //   name: "EDM SOUND CHECK",
      // },
      {
        time: "5:00 PM",
        name: "RAP SHOWCASE",
      },
      {
        time: "7:00 PM",
        name: "SKIT",
      },
      {
        time: "8:00 PM",
        name: "FASHION SHOW",
      },
      {
        time: "9:00 PM",
        name: "EDM NIGHT",
      },
    ],
  },

  {
    month: "OCTOBER",
    date: "02",
    day: "DAY-3",
    events: [
      {
        time: "10:00 AM",
        name: "MURDER MYSTERY",
      },
      {
        time: "2:00 PM",
        name: "PLOT TWIST",
      },
      {
        time: "5:00 PM",
        name: "DANCERS DEN",
      },
      {
        time: "7:00 PM",
        name: "KAVI SAMMELAN, MUSHAIRA",
      },
      {
        time: "9:00 PM",
        name: "MAIN ARTIST – 1",
      },
    ],
  },

  {
    month: "OCTOBER",
    date: "03",
    day: "DAY-4",
    events: [
      {
        time: "10:00 AM",
        name: "MEMEFEST",
      },
      {
        time: "2:00 PM",
        name: "E-SPORTS",
      },
      {
        time: "4:00 PM",
        name: "AD-WAR-TIZE",
      },
      {
        time: "5:00 PM",
        name: "RAAG SAMARPAN",
      },
      {
        time: "7:00 PM",
        name: "LOCAL ARTIST 1",
      },
      {
        time: "9:00 PM",
        name: "MAIN ARTIST",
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
        {day.events.map((event) => (
          <div
            className="schedule-event"
            key={`${event.time}-${event.name}`}
          >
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
          {/* Keyed on day.day ("DAY-1".."DAY-4"), which is unique across
              scheduleData, rather than on the array index. This list is static and
              never filtered, so the index was not actually causing a bug - but a
              stable key means it still won't if the schedule ever becomes
              filterable or reorderable. */}
          {scheduleData.map((day) => (
            <ScheduleCard
              day={day}
              key={day.day}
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
