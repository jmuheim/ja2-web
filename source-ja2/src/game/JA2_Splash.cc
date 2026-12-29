#include "JA2_Splash.h"
#include "VSurface.h"
#include "Timer_Control.h"
#include "MainMenuScreen.h"
#include "Video.h"
#include "GameRes.h"
#include "UILayout.h"

#include <memory>

UINT32 guiSplashFrameFade = 10;
UINT32 guiSplashStartTime = 0;


//Simply create videosurface, load image, and draw it to the screen.
void InitJA2SplashScreen(void)
{
	InitializeJA2Clock();

	if(isEnglishVersion() || isChineseVersion())
	{
		ClearMainMenu();
	}
	else
	{
		// In the 640x480 of the main menu that follows, not stretched over the whole frame: the page enlarges
		// that part to fill the window, and would show only the middle of a larger picture.
		ClearMainMenu();
		std::unique_ptr<SGPVSurface> const image(AddVideoSurfaceFromFile(GetMLGFilename(MLG_SPLASH)));
		SGPBox src;
		SGPBox dst;
		src.set(0, 0, image->Width(), image->Height());
		dst.set(STD_SCREEN_X, STD_SCREEN_Y, 640, 480);
		BltStretchVideoSurface(FRAME_BUFFER, image.get(), &src, &dst);
	}

	InvalidateScreen();
	RefreshScreen();

	guiSplashStartTime = GetJA2Clock();
}
