export type DemoValidatorAccount = {
  username: string;
  password: string;
  periodStatus: "OPEN" | "CLOSED";
};

export const localDemoValidators: DemoValidatorAccount[] = [
  {
    username: "validator.open",
    password: "DemoOpen2026!",
    periodStatus: "OPEN",
  },
  {
    username: "validator.closed",
    password: "DemoClosed2026!",
    periodStatus: "CLOSED",
  },
];
