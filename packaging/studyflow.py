#!/usr/bin/env python3
"""StudyFlow desktop launcher (GTK3 + WebKitGTK)."""

import os
import sys

# Defensively strip GTK-related env vars that can leak in from a snap-confined
# host process (e.g. running from inside VS Code's snap) and point GTK at the
# wrong module/library paths.
for _var in ("GTK_PATH", "GTK_EXE_PREFIX", "GDK_PIXBUF_MODULEDIR",
             "GDK_PIXBUF_MODULE_FILE", "GIO_MODULE_DIR", "GTK_IM_MODULE_FILE"):
    os.environ.pop(_var, None)

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")

from gi.repository import Gtk, WebKit2, GLib, Gdk  # noqa: E402

APP_ID = "com.studyflow.app"
APP_TITLE = "StudyFlow"


def find_app_dir():
    here = os.path.dirname(os.path.abspath(__file__))
    dev_path = os.path.join(os.path.dirname(here), "app", "index.html")
    if os.path.isfile(dev_path):
        return os.path.dirname(dev_path)
    installed_path = "/usr/share/studyflow/app/index.html"
    if os.path.isfile(installed_path):
        return os.path.dirname(installed_path)
    raise FileNotFoundError("Could not locate StudyFlow app/index.html")


def find_icon_path():
    for candidate in (
        "/usr/share/icons/hicolor/256x256/apps/studyflow.png",
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "icons", "256.png"),
    ):
        if os.path.isfile(candidate):
            return candidate
    return None


def build_webkit_context():
    data_dir = os.path.join(GLib.get_user_data_dir(), "studyflow", "webkit-data")
    cache_dir = os.path.join(GLib.get_user_cache_dir(), "studyflow", "webkit-cache")
    os.makedirs(data_dir, exist_ok=True)
    os.makedirs(cache_dir, exist_ok=True)

    manager = WebKit2.WebsiteDataManager(
        base_data_directory=data_dir,
        base_cache_directory=cache_dir,
    )
    context = WebKit2.WebContext.new_with_website_data_manager(manager)
    return context


def main():
    app_dir = find_app_dir()
    index_uri = GLib.filename_to_uri(os.path.join(app_dir, "index.html"), None)

    win = Gtk.Window(title=APP_TITLE)
    win.set_default_size(1280, 760)
    win.set_size_request(960, 600)

    icon_path = find_icon_path()
    if icon_path:
        win.set_icon_from_file(icon_path)

    context = build_webkit_context()
    settings = WebKit2.Settings()
    settings.set_enable_developer_extras(False)
    settings.set_enable_html5_local_storage(True)
    settings.set_enable_html5_database(True)
    settings.set_enable_javascript(True)
    settings.set_javascript_can_access_clipboard(False)

    webview = WebKit2.WebView.new_with_context(context)
    webview.set_settings(settings)
    webview.load_uri(index_uri)

    win.add(webview)
    win.connect("destroy", Gtk.main_quit)
    win.show_all()

    Gtk.main()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # noqa: BLE001
        sys.stderr.write("StudyFlow failed to start: {0}\n".format(exc))
        sys.exit(1)
