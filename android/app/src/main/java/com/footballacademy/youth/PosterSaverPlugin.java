package com.footballacademy.youth;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "PosterSaver")
public class PosterSaverPlugin extends Plugin {
    private static final String PREFIX = "data:image/png;base64,";
    private static final String DIRECTORY = Environment.DIRECTORY_PICTURES + "/绿茵青春物语";

    private static String safeFileName(String input) {
        String name = input == null ? "" : input.trim()
            .replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_")
            .replaceFirst("(?i)\\.png$", "")
            .replaceAll("^[. ]+|[. ]+$", "");
        return (name.isEmpty() ? "football-academy-poster" : name) + ".png";
    }

    @PluginMethod
    public void savePng(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("UNSUPPORTED_ANDROID_VERSION");
            return;
        }
        String data = call.getString("base64");
        if (data == null || data.trim().isEmpty()) {
            call.reject("MISSING_BASE64");
            return;
        }
        data = data.trim();
        byte[] bytes;
        try {
            bytes = Base64.decode(data.startsWith(PREFIX) ? data.substring(PREFIX.length()) : data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("INVALID_BASE64", e);
            return;
        }
        if (bytes.length == 0) {
            call.reject("EMPTY_PNG");
            return;
        }

        String fileName = safeFileName(call.getString("fileName"));
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.Images.Media.DISPLAY_NAME, fileName);
        values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
        values.put(MediaStore.Images.Media.RELATIVE_PATH, DIRECTORY);
        values.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri uri = null;
        try {
            uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IOException("MediaStore insert failed");
            try (OutputStream stream = resolver.openOutputStream(uri)) {
                if (stream == null) throw new IOException("Cannot open poster output");
                stream.write(bytes);
            }
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            if (resolver.update(uri, values, null, null) != 1) {
                throw new IOException("MediaStore publish failed");
            }
        } catch (Exception e) {
            if (uri != null) {
                try {
                    resolver.delete(uri, null, null);
                } catch (RuntimeException cleanupError) {
                    e.addSuppressed(cleanupError);
                }
            }
            call.reject("POSTER_SAVE_FAILED", e);
            return;
        }
        JSObject result = new JSObject();
        result.put("saved", true);
        result.put("uri", uri.toString());
        result.put("path", DIRECTORY + "/" + fileName);
        call.resolve(result);
    }
}
