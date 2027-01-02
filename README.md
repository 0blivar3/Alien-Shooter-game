# XENOMORPH: OUTBREAK
A modular browser-based 3D top-down sci-fi shooter.

## Run locally
Serve this directory over HTTP (ES modules do not run reliably from file://):
```bash
python -m http.server 8080
```
Open http://localhost:8080. Three.js is loaded from jsDelivr, so internet access is required.

## Controls
WASD move · Mouse aim · LMB fire · 1/2/3 switch weapons · Q cycle weapons · X toggle rifle ammunition · R reload · Shift sprint · F3 AI debug · Esc pause

## Current implementation
- Three.js renderer, ACES tone mapping, exponential fog and shadow maps
- Procedural industrial facility blockout, point lights and flicker
- Follow camera, mouse aim and player movement
- Three selectable weapons: assault rifle, combat shotgun and service pistol, each with independent magazines, reserves, fire rates and reload times
- Weapon-specific pellet spread, effective range, muzzle flash colors, shot noise and bounded tracer effects
- Procedural weapon meshes for all three guns, animated recoil and subtle camera kick
- Weapon-specific synthesized gunshot and reload sound profiles using Web Audio
- Impact sparks on surfaces and aliens, with distinct visual signatures for armor-piercing rounds
- Rifle ammunition toggle: standard rounds or armor-piercing rounds with a dedicated magazine and reserve; AP rounds deal increased damage to Brutes
- Hit-confirm feedback, raycast hit detection and head/body damage multipliers
- Four alien archetypes with melee and acid projectile attacks
- Enemy A* navigation around facility walls and solid props, with staggered route refresh
- Role-based tactical AI: Runners flank, Stalkers reposition for ambush angles, Brutes push directly, and Spitters select firing lanes with clear line of sight and a complete A* route
- Enemy patrol routes, squad spacing, wall-attenuated squad alerts, sound investigation and last-known-player search
- Coordinated flank lanes with role-specific spacing; Spitter firing-lane searches are cached to limit repeated A* work
- Damaged non-Brute aliens can seek reachable cover, score positions by route length and threat distance, then hold the selected position while the threat remains active
- Enemies with line of sight react to player reloads: Runners and Stalkers accelerate their push, while heavier roles receive smaller pressure bonuses
- Sound propagation attenuated by solid walls; F3 toggles AI path and goal debug
- Enemy line-of-sight checks, head/body/limb hit zones, localized hit reactions, knockback and fading corpses
- Sustained limb damage can sever alien legs; detached parts tumble with simple physics, bounce, fade and dispose their resources
- Biological hit sprays and short-lived floor splatters vary by alien archetype and hit zone; deaths trigger a larger burst
- Damaged Spitters enter a brief acid-enraged state: brighter bioluminescence, faster repositioning and quicker acid attacks
- Brutes have destructible shoulder armor plates that absorb most incoming damage until shattered
- Runner movement slows as its legs are severed; heavy impacts can briefly stagger larger aliens
- Damaged Spitters leak cosmetic acid droplets and leave short-lived biological traces while recovering
- Enemy silhouettes now have archetype-specific anatomy: Runner spines/claws, Stalker jaw/tail, and Spitter acid sacs
- Brutes perform a telegraphed ground slam with a radial shockwave; Runners deal stronger leap-strike damage and Stalkers punish close-range openings
- Four destructible fuel barrels can be detonated by gunfire; chain reactions propagate between nearby barrels with reduced secondary blast damage, while explosions ignite surviving aliens and damage the player\n- Electrical distribution panels can be shot to release a localized EMP pulse that briefly stuns and interrupts nearby aliens
- Distinct procedural death collapses for Runner, Stalker, Brute and Spitter archetypes
- Telegraph rings warn of incoming melee and Spitter attacks; each alien type uses a distinct wind-up pose and timing, and taking a hit interrupts its pending attack
- Acid impacts leave short-lived damaging floor pools
- HUD, deployment/pause/restart screens and synthesized Web Audio feedback

This is an early playable foundation. The next milestones are advanced combat encounters, real licensed GLB assets, skeletal animation, richer combat/AI, post-processing, persistence, campaign and performance profiling.