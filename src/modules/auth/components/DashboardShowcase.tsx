"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  LayoutDashboard,
  FolderGit2,
  GitPullRequest,
  CreditCard,
  Settings2,
  Maximize2,
  X,
} from "lucide-react";
import Carousel from "./showcase/Carousel";
import { useLandingTheme } from "./showcase/HeaderControls";
import s from "./showcase/showcase.module.css";
import c from "./showcase/dashboard-tour.module.css";

const views = [
  {
    name: "Overview",
    icon: LayoutDashboard,
    image: "overview",
    description:
      "See pull requests, AI reviews and contribution activity together.",
  },
  {
    name: "Repositories",
    icon: FolderGit2,
    image: "connections",
    description:
      "Check indexing status, pause automatic reviews or skip drafts by repository.",
  },
  {
    name: "Reviews",
    icon: GitPullRequest,
    image: "history",
    description:
      "Search by title, repository or PR number, then open the review or pull request.",
  },
  {
    name: "Subscription",
    icon: CreditCard,
    image: "billing",
    description:
      "Track review usage across your account and see the breakdown by repository.",
  },
  {
    name: "Settings",
    icon: Settings2,
    image: "settings-repos",
    description:
      "Manage connected repositories and disconnect the ones you no longer use.",
  },
];

const screenshot = (image: string, dark: boolean) =>
  `/dashboard-tour/${image}${dark ? "" : "-light"}.png`;

const makeSlides = (dark: boolean) =>
  views.map((view) => (
    <Image
      key={view.image}
      src={screenshot(view.image, dark)}
      alt={view.name + " in PRism’s demo workspace"}
      width={1440}
      height={1050}
      unoptimized
      draggable={false}
    />
  ));
const darkSlides = makeSlides(true);
const lightSlides = makeSlides(false);

export default function DashboardShowcase() {
  const [active, setActive] = useState(0);
  const carousel = useRef<{ goTo: (index: number) => void }>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dark = useLandingTheme();
  const view = views[active];
  return (
    <section
      className={c.tour}
      id="dashboard-tour"
      aria-labelledby="tour-title"
    >
      <div className={c.intro}>
        <span className={s.kicker}>Dashboard tour</span>
        <h2 id="tour-title">Inside your PRism workspace.</h2>
        <div
          className={c.choices}
          role="group"
          aria-label="Choose a dashboard view"
        >
          {views.map(({ name, icon: Icon }, index) => (
            <button
              key={name}
              type="button"
              aria-pressed={active === index}
              onClick={() => carousel.current?.goTo(index)}
            >
              <Icon size={18} aria-hidden />
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className={c.gallery}>
        <Carousel
          ref={carousel}
          items={dark ? darkSlides : lightSlides}
          baseWidth="100%"
          aspectRatio={1440 / 1050}
          theme={dark ? "dark" : "light"}
          effect="scale"
          frame={false}
          peek={128}
          gap={24}
          radius={18}
          arrows
          loop
          onChange={setActive}
        />
        <div className={c.caption}>
          <p aria-live="polite">
            <strong>{view.name}</strong>
            {view.description}
          </p>
          <button
            type="button"
            aria-label="Enlarge screenshot"
            onClick={() => dialog.current?.showModal()}
          >
            <Maximize2 size={18} />
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        className={c.zoom}
        aria-label={view.name + " screenshot"}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <header>
          {view.name} · Demo workspace
          <button
            type="button"
            aria-label="Close screenshot"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </header>
        <div>
          <Image
            unoptimized
            src={screenshot(view.image, dark)}
            alt={view.description}
            width={1440}
            height={1050}
          />
        </div>
      </dialog>
    </section>
  );
}
