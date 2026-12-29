import { expect, test } from "vitest";
import { nextMission } from "./next";
import type { Mission } from "./schema";

const mission: Mission = {
  id: "1",
  title: "กินข้าวด้วยกัน",
  details: "นัดวันกับคู่",
  kind: "weekly",
  weekNo: "3",
  startsOn: "2027-01-11",
  endsOn: "2027-01-17",
  status: "open",
  confirmed: false,
};

test("the first mission starts on a Monday, today included", () => {
  expect(nextMission([], "2027-01-11")).toMatchObject({
    kind: "weekly",
    weekNo: "1",
    startsOn: "2027-01-11",
    endsOn: "2027-01-17",
  });
  expect(nextMission([], "2027-01-12")).toMatchObject({
    startsOn: "2027-01-18",
    endsOn: "2027-01-24",
  });
});

test("the next one follows the last weekly mission", () => {
  const special: Mission = {
    ...mission,
    kind: "special",
    weekNo: "",
    endsOn: "2027-03-01",
  };
  const earlier: Mission = {
    ...mission,
    weekNo: "2",
    startsOn: "2027-01-04",
    endsOn: "2027-01-10",
  };
  expect(nextMission([earlier, mission, special], "2027-01-12")).toMatchObject({
    weekNo: "4",
    startsOn: "2027-01-18",
    endsOn: "2027-01-24",
  });
});

test("it never starts in the past", () => {
  expect(nextMission([mission], "2027-02-03")).toMatchObject({
    weekNo: "4",
    startsOn: "2027-02-08",
    endsOn: "2027-02-14",
  });
});
