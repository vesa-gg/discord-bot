import { client } from "../src/Client";

describe("Client", () => {
  it("Should only let user mentions ping by default", () => {
    expect(client.options.allowedMentions).toEqual({ parse: ["users"] });
  });
});
