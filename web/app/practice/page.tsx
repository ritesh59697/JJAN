"use client";

import { TopBar } from "../TopBar";
import { Footer } from "../Footer";
import { Practice } from "../Practice";

export default function PracticePage() {
  return (
    <div className="container">
      <TopBar />
      <div className="stage solo"><Practice /></div>
      <Footer />
    </div>
  );
}
