import { CustomInteraction } from "../../../../src/commands/interaction";
import SpyInstance = jest.SpyInstance;
import {
  GuildMember,
  GuildMemberRoleManager,
  InteractionEditReplyOptions,
  InteractionReplyOptions,
  Message,
  MessagePayload,
  PermissionFlagsBits,
  PermissionsBitField,
  ReadonlyCollection,
  Role,
  RoleResolvable,
} from "discord.js";
import { RoleAssignmentCommand } from "../../../../src/commands/league/admin/role-assign";
import { AuthService } from "@vesa-gg/core";
import { AlertService } from "../../../../src/services/alert";
import { provideMagickalMock } from "../../../mocks/magickal-mock";

describe("Assign roles", () => {
  let basicInteraction: CustomInteraction;

  let addRoleSpy: SpyInstance<
    Promise<GuildMember>,
    [
      roleOrRoles:
        | RoleResolvable
        | readonly RoleResolvable[]
        | ReadonlyCollection<string, Role>,
      reason?: string | undefined,
    ],
    string
  >;
  let memberFetchSpy: SpyInstance<Promise<GuildMember>, [id: string], string>;
  let editReplySpy: SpyInstance<
    Promise<Message<boolean>>,
    [argument: string | MessagePayload | InteractionEditReplyOptions],
    string
  >;
  let followupSpy: SpyInstance<
    Promise<Message<boolean>>,
    [reply: string | InteractionReplyOptions | MessagePayload],
    string
  >;

  const mockAuthService = provideMagickalMock(AuthService);

  let command: RoleAssignmentCommand;
  let returnedRole: Role;

  beforeAll(() => {
    command = new RoleAssignmentCommand(
      provideMagickalMock(AlertService),
      mockAuthService,
    );
    returnedRole = {
      id: "discord role id",
      name: "Division 1",
      editable: true,
    } as Role;
    basicInteraction = {
      options: {
        getRole: () => returnedRole,
        getString: jest.fn(),
      },
      reply: jest.fn(),
      invisibleReply: jest.fn(),
      followUp: jest.fn(),
      editReply: jest.fn(),
      guild: {
        members: {
          fetch: jest.fn(),
        },
      },
    } as unknown as CustomInteraction;

    editReplySpy = jest.spyOn(basicInteraction, "editReply");
    followupSpy = jest.spyOn(basicInteraction, "followUp");
    jest
      .spyOn(basicInteraction.options, "getString")
      .mockReturnValue("123 456,,789");
  });

  beforeEach(() => {
    if (!basicInteraction.guild) {
      fail("Guild on interaction not set");
    }

    const fakeMember: GuildMember = {
      roles: {
        add: jest.fn(),
      } as unknown as GuildMemberRoleManager,
    } as GuildMember;

    memberFetchSpy = jest.spyOn(
      basicInteraction.guild.members,
      "fetch",
    ) as SpyInstance;
    memberFetchSpy.mockReturnValue(Promise.resolve(fakeMember));
    addRoleSpy = jest.spyOn(fakeMember.roles, "add");
    memberFetchSpy.mockClear();
    addRoleSpy.mockClear();
    editReplySpy.mockClear();
    jest.spyOn(mockAuthService, "permissionsFor").mockResolvedValue(new Set());
    followupSpy.mockClear();
  });

  it("Should add role to user", async () => {
    await command.run(basicInteraction);
    expect(memberFetchSpy.mock.calls).toEqual([["123"], ["456"], ["789"]]);
    expect(addRoleSpy.mock.calls).toEqual([
      [
        {
          id: "discord role id",
          name: "Division 1",
          editable: true,
        },
      ],
      [
        {
          id: "discord role id",
          name: "Division 1",
          editable: true,
        },
      ],
      [
        {
          id: "discord role id",
          name: "Division 1",
          editable: true,
        },
      ],
    ]);
    expect(followupSpy).toHaveBeenCalledWith(
      "Successfully added the <@&discord role id> role to 3 member(s).",
    );
  });

  it("Should reply with an error if discord add fails", async () => {
    let count = -1;
    addRoleSpy.mockImplementation(() => {
      count++;
      if (count === 1) {
        throw Error("Discord hates you");
      } else {
        return Promise.resolve({} as GuildMember);
      }
    });

    await command.run(basicInteraction);

    expect(followupSpy).toHaveBeenCalledWith(
      "Successfully added the <@&discord role id> role to 2 member(s).\nFailed to add to 1 out of 3:\n456: Error: Discord hates you",
    );
  });

  it("Should reply with an error if no roles were added", async () => {
    jest.spyOn(basicInteraction.options, "getString").mockReturnValueOnce("");

    await command.run(basicInteraction);

    expect(followupSpy).toHaveBeenCalledWith(
      "Failed to add <@&discord role id> to any users",
    );
  });

  it("Should reply with an error if no roles were added and there were failures", async () => {
    addRoleSpy.mockImplementation(() => {
      throw Error("Discord hates you");
    });

    await command.run(basicInteraction);

    expect(followupSpy).toHaveBeenCalledWith(
      "Failed to add <@&discord role id> to any users\nFailed to add to 3 out of 3:\n" +
        "123: Error: Discord hates you\n" +
        "456: Error: Discord hates you\n" +
        "789: Error: Discord hates you",
    );
  });

  describe("roles that grant access", () => {
    it("Should refuse a role that grants bot permissions", async () => {
      jest
        .spyOn(mockAuthService, "permissionsFor")
        .mockResolvedValueOnce(new Set(["scrim_admin", "manage_permissions"]));
      await command.run(basicInteraction);
      expect(mockAuthService.permissionsFor).toHaveBeenCalledWith({
        roleIds: ["discord role id"],
      });
      expect(editReplySpy).toHaveBeenCalledWith(
        "<@&discord role id> grants bot permissions (manage_permissions, scrim_admin), so it can't be assigned with /role-assign",
      );
      expect(memberFetchSpy).not.toHaveBeenCalled();
      expect(addRoleSpy).not.toHaveBeenCalled();
    });

    it("Should refuse a role with Discord's Administrator permission", async () => {
      const adminRole = {
        ...returnedRole,
        permissions: new PermissionsBitField(PermissionFlagsBits.Administrator),
      } as unknown as Role;
      jest
        .spyOn(basicInteraction.options, "getRole")
        .mockReturnValueOnce(adminRole);
      await command.run(basicInteraction);
      expect(editReplySpy).toHaveBeenCalledWith(
        "<@&discord role id> has Discord's Administrator permission, so it can't be assigned with /role-assign",
      );
      expect(addRoleSpy).not.toHaveBeenCalled();
    });
  });
});
