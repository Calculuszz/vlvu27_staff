const shapes = {
  flag: "M6 21V4M6 5c4-2 7 2 12 0v9c-5 2-8-2-12 0",
  ask: "M4 5h16v11h-8l-4 4v-4H4zM9.8 9a2.2 2.2 0 1 1 3 2.1c-.6.3-.8.6-.8 1.2M12 14v.1",
  plus: "M12 5v14M5 12h14",
  chart: "M4 20h16M7 20v-6M12 20V6M17 20v-9",
  rank: "M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.2 4.5 3.5 4.5M16 6h3.5c0 3-1.2 4.5-3.5 4.5M12 14v4M8.5 20h7",
  home: "M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6",
  inbox: "M4 5h16v14H4zM4 13h5l1.5 2.5h3L15 13h5",
  buddy:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.4-3.6 3-5.5 6.5-5.5s6.1 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 6.3M18 14.8c2 .8 3.2 2.6 3.5 5.2",
  care: "M12 20C5 15.5 3 12 3 8.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 9 1.8C21 12 19 15.5 12 20Z",
  access: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  back: "M10 6l-6 6 6 6M4 12h16",
  open: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
};

export type IconName = keyof typeof shapes;

export const AdminIcon = ({ name }: { name: IconName }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden
    className="size-6 shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
  >
    <path d={shapes[name]} />
  </svg>
);
