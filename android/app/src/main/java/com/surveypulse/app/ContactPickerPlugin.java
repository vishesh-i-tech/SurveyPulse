package com.surveypulse.app;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import android.util.Log;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * SurveyPulse — Native Android Contact Picker Plugin
 *
 * Launches the Android system contact picker via Intent.ACTION_PICK on
 * ContactsContract.CommonDataKinds.Phone.CONTENT_URI.
 *
 * Privacy & Security Architecture:
 * 1. Uses system Intent.ACTION_PICK — requires NO broad READ_CONTACTS permission.
 * 2. Only receives the single contact explicitly chosen by the user in system UI.
 * 3. Never reads, queries, stores, or transmits the user's address book.
 * 4. Resolves display name and phone number, stripping extraneous spaces/hyphens.
 */
@CapacitorPlugin(name = "ContactPicker")
public class ContactPickerPlugin extends Plugin {
    private static final String TAG = "ContactPickerPlugin";

    @PluginMethod
    public void pickContact(PluginCall call) {
        try {
            Intent intent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
            startActivityForResult(call, intent, "handleContactPickResult");
        } catch (Exception e) {
            Log.e(TAG, "Failed to launch contact picker intent: " + e.getMessage(), e);
            call.reject("FAILED_TO_OPEN_PICKER", e.getMessage());
        }
    }

    @ActivityCallback
    private void handleContactPickResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            ret.put("name", "");
            ret.put("phoneNumber", "");
            call.resolve(ret);
            return;
        }

        Uri contactUri = result.getData().getData();
        if (contactUri == null) {
            JSObject ret = new JSObject();
            ret.put("cancelled", true);
            ret.put("name", "");
            ret.put("phoneNumber", "");
            call.resolve(ret);
            return;
        }

        String name = "";
        String phoneNumber = "";

        String[] projection = new String[]{
            ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
            ContactsContract.CommonDataKinds.Phone.NUMBER
        };

        try (Cursor cursor = getActivity().getContentResolver().query(contactUri, projection, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int nameIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                int numberIdx = cursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);

                if (nameIdx != -1) {
                    name = cursor.getString(nameIdx);
                }
                if (numberIdx != -1) {
                    phoneNumber = cursor.getString(numberIdx);
                }
            }
        } catch (SecurityException se) {
            Log.e(TAG, "SecurityException resolving picked contact: " + se.getMessage(), se);
            call.reject("PERMISSION_DENIED", "Access to the selected contact was denied by the system.");
            return;
        } catch (Exception e) {
            Log.e(TAG, "Error resolving contact uri: " + e.getMessage(), e);
        }

        String cleanedNumber = cleanPhoneNumber(phoneNumber);

        JSObject ret = new JSObject();
        ret.put("cancelled", false);
        ret.put("name", name != null ? name.trim() : "");
        ret.put("phoneNumber", cleanedNumber);
        call.resolve(ret);
    }

    public static String cleanPhoneNumber(String raw) {
        if (raw == null) return "";
        String trimmed = raw.trim();
        // Remove spaces, parentheses, dashes
        return trimmed.replaceAll("[\\s\\-\\(\\)]", "");
    }
}
