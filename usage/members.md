# Member Commands

Commands any member can use

## /signup
Signup for the scrim

![signup example image](/usage/assets/signup.png)

![success image](/usage/assets/signup-success.png)

Can only be used in a scrim signup post created by the bot

Fill out the required fields: team name, player 1, player 2, and player 3

You don't have to be one of the players to sign a team up. The signup is refused if:

* the team name is already taken in this scrim (names can be up to 25 characters)
* any player isn't in the scrim Discord
* any player is already on another team in this scrim
* any player hasn't linked their Overstat (see [/link-overstat](#link-overstat)), unless the requirement is turned off or you have the `manage_signups` permission
* any player is banned from scrims on the day of the scrim

## /dropout
Drop out of the scrim

![dropout example image](/usage/assets/dropout.png)

![success image](/usage/assets/dropout-success.png)

Can only be used in a scrim signup post created by the bot

Will only work if you are a player on the team, signed up the team, or have the `manage_signups` permission

Fill out the required field: team name, exactly as it was signed up

## /change-team-name
Change your team name for the scrim

![change team name example image](/usage/assets/change-team-name.png)

![success image](/usage/assets/change-team-name-success.png)


Can only be used in a scrim signup post created by the bot

Will only work if you are a player on the team, signed up the team, or have the `manage_signups` permission

Fill out the required fields: old team name (exactly as it was signed up), new team name (up to 25 characters, and not already taken in this scrim)

## /sub-player
Sub a player for a different player

![sub player example image](/usage/assets/sub-player.png)

![success image](/usage/assets/sub-player-success.png)


Can only be used in a scrim signup post created by the bot

Will only work if you are a player on the team, signed up the team, or have the `manage_signups` permission

Fill out the required fields: team-name (exactly as it was signed up), remove-player, add-player

The new player must be in the scrim Discord, even if an admin makes the sub. They can't be on any team in this scrim or banned from scrims on the day of the scrim. They also need their Overstat linked, unless that requirement is turned off

Rosters lock before the scrim, 2 hours before the start by default. After that, ping your host to make the sub

People with `manage_signups` can sub after roster lock, and can sub in a player without Overstat, but not a banned one

## /current-position
Gets the current priority position of your team for this scrim

![current position example image](/usage/assets/current-position.png)

![success image](/usage/assets/current-position-success.png)

Can only be used in a scrim signup post created by the bot

Shows every team in this scrim that you play on or signed up. Only you can see the reply

The position counts the whole list, waitlist included, and can change as more teams sign up. Except in tournaments, which don't use prio, it also shows your team's prio. In regular scrims it says how many other teams have high or low prio

## /link-overstat
Links an overstat overview url to your discord account so we can gauge your skill level

![link overstat example image](/usage/assets/link-overstat.png)

![success image](/usage/assets/link-overstat-success.png)


Can be used in a specific bot channel #link-overstat

Fill out the required field: overstat, the link to your player page (https://overstat.gg/player/...)

Running it again replaces your current link. Everyone in the channel can see the reply when it works

Linking another player with the optional player field needs the `manage_player_links` permission

## /get-overstat
Shows the overstat link for your discord account. Only you can see the reply

Looking up another player with the optional player field needs the `manage_player_links` permission
