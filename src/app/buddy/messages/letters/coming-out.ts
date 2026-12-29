/** The letter that was opened a moment ago. A reload does not play it again. */
let opened: string | undefined;

export const letterComesOut = (id: string) => {
  opened = id;
};

/** Whether the letter still has to come out of its envelope. */
export const isComingOut = (id: string) => opened === id;

export const letterIsOut = () => {
  opened = undefined;
};
