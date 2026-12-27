# Admin Commands
Commands only admins can use.

The general flow:

* Signup post is created with the /create-scrim command
* When lobby sorting is to begin /get-signups is called to get all the teams (teams are sorted by prio, so low prio teams are last and the first to be wait listed if the lobbies don't fill evenly)
* When scrim is completed /compute-scrim is ran to collate all stats for the players in the scrim, this can be ran multiple times if scrim has multiple lobbies
* After all lobbies have been computed you can use /close-scrim to delete the signup post (this is a destructive command, you will not be able to compute after closing)

## /create-scrim
Creates a scrim, creates the associated signup post in the forum specified when calling the command

![Create scrim](/usage/assets/admins/create-scrim.png)
![Create scrim success](/usage/assets/admins/create-scrim-success.png)

Please use #bot-handling in area-51 for now to run this command

Fill out the required fields: datetime ( mm/dd hha. Ex: 1/26 8pm), forum-channel (the forum to post it in), scrim-type (regular, tournament or league)

The bot is programmed to take eastern time

Optionally add a name to it, this will be appended to the date in the name of the scrim signup. Something like ED/WE to specify the maps

## /get-signups
Get the signups for a scrim, only sends the list to the user calling the command, no one else can see it


![Get signups](/usage/assets/admins/get-signups.png)
![Get signups success](/usage/assets/admins/get-signups-success.png)

In addition to replying with all the teams it also returns csv files:

* `signups.csv`: every team in prio order, with the wait list at the end
* `signups-mmr.csv`: the main list split into lobbies by average team MMR, strongest first. Teams with a player missing MMR are at the top, marked UNKNOWN, so you can place them by hand. Only included when there are at least two full lobbies

MMR is saved for up to 12 hours. Set the optional refresh-mmr field to true to fetch it again

You can download a csv and then import it into a google sheet by using `file -> import -> select your downloaded file -> and then choosing "append to current sheet" for import location`

![Google sheet import](/usage/assets/admins/get-signups-google.png)

Can only be used in a signup post created by the bot

## /compute-scrim
Computes stats for the scrim, once elo is set up it will calculate elo changes for all players in the lobby that have their discord and overstat linked.

Run this once the overstat has been archived

You can compute up to 3 lobbies at a time for the scrim, you can also recompute a lobby if something with the overstat needed to change (forgot a game, used a wrong game, etc...)

If you computed a lobby that is not part of the scrim please contact a developer to remove it

![Compute scrim](/usage/assets/admins/compute-scrim.png)
![Compute scrim success](/usage/assets/admins/compute-scrim-success.png)

Can only be used in a signup post created by the bot

Fill out the required fields: full overstat link (not shortened)
Optionally add overstat-link-2 and/or overstat-link-3 if there are more than one lobby to compute for the channel

## /close-scrim
Close the scrim, deletes the post and sets the scrim to not active.
Only run this after computing the scrim

![Close scrim](/usage/assets/admins/close-scrim.png)
![Close scrim success](/usage/assets/admins/close-scrim-success.png)

Can only be used in a signup post created by the bot

## /add-prio
Add a prio entry to up to three players

Please use the usual low prio channel

![Add prio](/usage/assets/admins/add-prio.png)
![Add prio success](/usage/assets/admins/add-prio-success.png)

Fill out the required fields: amount (negative for low prio), reason, player 1, end date

Start date defaults to the current eastern date, but can be specified with the start date option

Optionally add player 2 and player 3

## /expunge-prio
Expunge up to three prio entries. This deletes a specific entry, it does not remove all prio from a player

Please use the usual low prio channel

Fill out the required fields: reason, prio id 1. The id can be found in the response to the command where prio was added

Optionally add prio id 2 and prio id 3

## /scrim-ban
Ban up to three players from signing up for scrims, or being subbed in, until the end date

This also removes any team a banned player is already on from active scrims during the ban. The reply lists the teams that were removed, and any you need to remove by hand

Fill out the required fields: user1, enddate, reason. The ban lasts through the whole end date, Eastern time

Start date defaults to when you run the command, but can be specified with the startdate option

Optionally add user2 and user3

The reply includes a ban id for each player. You need it to remove the ban with /expunge-ban

## /expunge-ban
Expunge up to three bans. This deletes specific ban entries, so a player with more than one ban is still banned by the others

It does not put back any teams that /scrim-ban removed, they have to sign up again

Fill out the required field: ban-id1. The id can be found in the response to the /scrim-ban command

Optionally add ban-id2 and ban-id3

## /grant-permission
Lets everyone with a role use one permission's commands. You need `manage_permissions`, and you can only grant permissions you have yourself

Please use #bot-handling

Fill out the required fields: role, permission

The command lists every permission you can pick. For what each one allows, see [core's permissions list](https://github.com/vesa-gg/core/blob/main/docs/business-rules.md#who-can-do-what-permissions)

## /revoke-permission
Stops a role from granting a permission. Same rules as /grant-permission, and the last role with `manage_permissions` can't lose it

Please use #bot-handling

Fill out the required fields: role, permission

## /list-permissions
Shows every role that grants permissions and what each one grants, grouped into scrim server and league server roles. Roles the bot can't find in either server are listed separately with their ID so they can be revoked. Needs `manage_permissions`

## /role-assign
Gives one role to a list of users in the league server. Needs `league_admin`

Fill out the required fields: role, user-ids. Separate the user IDs with spaces or commas

It refuses roles that grant bot permissions or Discord's Administrator permission, assign those by hand. The reply says how many users got the role, and lists any that failed with the reason

## /get-user
Tries to find the user linked to the overstat link provided

Use whatever channel you want

Fill out the required field: overstat-link


![Get user](/usage/assets/admins/get-user.png)
![Get user success](/usage/assets/admins/get-user-success.png)
