# Two old input bugs: volume sliders that jump, Escape that swallows the next release

- **Status:** implemented (engine patches 0028 and 0029, build `19ab4a98e8be`), covered by the regression tests; iPad test pending
- **Date:** 2026-12-29

## Volume sliders

The user could hardly set the volume of music, effects and speech: the sliders did not stay where they were let go.

Cause (`Slider.cc`): when the pointer leaves a slider with the button down, the game keeps moving that slider. A finger does not travel, it jumps. So the slider touched last was "left" at the moment the next finger came down, already with the button down, and took that finger for its own. Touching "speech" moved "effects", and a tap on "Done" at the bottom sent the last slider to its end.

Now the slider under the press is the one that moves, until the release. A mouse behaves as before. The sliders on the I.M.P. pages work differently and do not have the problem (from reading the code).

## Escape

Found by the new test for the vehicle: after a tap on the ground and Escape, the first rubber band stayed open, the second one worked. It is a bug of the original game and there with a mouse as well.

Cause (`Turn_Based_Input.cc`): Escape calls off the click that is being held, but set the flag for it also when no button was down. The flag stayed and swallowed the next release: a rubber band did not close, and from reading the code a mouse click could get lost. Now it is only set while the button is down.
