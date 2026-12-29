const timeZone = "Asia/Bangkok";
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone,
});
const day = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  timeZone,
});

/** As in the design: "11.40 น." */
export const timeOf = (sentAt: string) =>
  `${clock.format(new Date(sentAt)).replace(":", ".")} น.`;

/** "29 ธ.ค." */
export const dayOf = (sentAt: string | Date) => day.format(new Date(sentAt));
