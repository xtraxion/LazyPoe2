LazyPoe2 DE - Windows portable edition

Extract the entire ZIP into a writable folder and run lazy-poe2.exe. Keep
portable.txt next to the executable: this marker selects portable mode. Do not
run the executable from inside the ZIP or remove the marker.

Portable data is stored in the data folder beside the executable. Close the app
before moving or backing up the whole folder. Treat the data folder as private:
it may contain settings, logs and trade-site login information.

To update, close the app, extract the new portable ZIP into the same folder,
replacing the executable and README but keeping the existing data folder and
portable.txt. Do not use the installer to update a portable copy.

Windows may require the Microsoft Edge WebView2 Runtime. This executable is
not Authenticode code-signed; Windows may display a SmartScreen warning. The
installer's updater signature is separate from Windows code signing.

Only one copy of LazyPoe2 runs at a time: starting a second one, installed
or portable, shows the running one's window.

The webview data in the data folder belongs to the installed Edge WebView2
runtime. An older runtime on another machine can refuse it. If the app then
doesn't start, back up the folder and delete data\webview: it holds the saved
window options and the wealth history next to the cached prices.
