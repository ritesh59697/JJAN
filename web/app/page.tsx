"use client";

import { useEffect } from "react";
import { TopBar, NotWiredNotice } from "./TopBar";
import { Landing } from "./Landing";

// `/` explains the product and holds the practice circle. The app lives at /dashboard.
export default function Home() {
  // Sections are client rendered, so on a cold load of /#new the target does not exist when
  // the browser first tries to jump to it.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
  }, []);

  return (
    <div className="container">
      <TopBar />
      <NotWiredNotice />
      <Landing />
    </div>
  );
}
