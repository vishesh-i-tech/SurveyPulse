package com.surveypulse.app;

import android.app.Activity;
import android.content.Intent;
import android.util.Log;
import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.google.android.gms.auth.GoogleAuthException;
import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.UserRecoverableAuthException;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.CommonStatusCodes;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.tasks.Task;

import java.io.IOException;

/**
 * SurveyPulse — Native Android Google Drive Authorization Plugin
 *
 * Implements Google Play Services GoogleSignIn and GoogleAuthUtil APIs to acquire
 * short-lived OAuth 2.0 access tokens for 'https://www.googleapis.com/auth/drive.appdata'
 * without relying on embedded WebViews or custom scheme browser redirects.
 */
@CapacitorPlugin(name = "GoogleDriveAuth")
public class GoogleDriveAuthPlugin extends Plugin {
    private static final String TAG = "GoogleDriveAuth";
    private static final String DRIVE_APPDATA_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

    @PluginMethod
    public void signIn(PluginCall call) {
        try {
            Scope driveScope = new Scope(DRIVE_APPDATA_SCOPE);
            GoogleSignInOptions.Builder gsoBuilder = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                    .requestEmail()
                    .requestScopes(driveScope);

            String serverClientId = call.getString("serverClientId");
            if (serverClientId != null && !serverClientId.trim().isEmpty() && !serverClientId.equals("YOUR_GOOGLE_CLIENT_ID")) {
                try {
                    gsoBuilder.requestIdToken(serverClientId.trim());
                } catch (Exception e) {
                    Log.w(TAG, "Optional requestIdToken skipped: " + e.getMessage());
                }
            }

            GoogleSignInClient client = GoogleSignIn.getClient(getActivity(), gsoBuilder.build());
            Intent signInIntent = client.getSignInIntent();
            startActivityForResult(call, signInIntent, "handleSignInResult");
        } catch (Exception e) {
            Log.e(TAG, "Error launching Google sign in", e);
            call.reject("Failed to initiate Google sign in: " + e.getMessage(), "INIT_FAILED");
        }
    }

    @ActivityCallback
    private void handleSignInResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.reject("User cancelled Google sign in", "CANCELLED");
            return;
        }

        Intent data = result.getData();
        Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
        try {
            GoogleSignInAccount account = task.getResult(ApiException.class);
            if (account == null) {
                call.reject("Failed to obtain Google account from sign in result", "AUTH_FAILED");
                return;
            }
            acquireAccessToken(call, account);
        } catch (ApiException e) {
            int statusCode = e.getStatusCode();
            if (statusCode == CommonStatusCodes.CANCELED || statusCode == 12501) { // 12501 = GoogleSignInStatusCodes.SIGN_IN_CANCELLED
                call.reject("User cancelled Google sign in", "CANCELLED");
            } else if (statusCode == CommonStatusCodes.NETWORK_ERROR || statusCode == 7) {
                call.reject("Network error during Google sign in", "NETWORK_ERROR");
            } else {
                call.reject("Google sign in failed with status code " + statusCode + ": " + e.getMessage(), "AUTH_FAILED");
            }
        }
    }

    private void acquireAccessToken(PluginCall call, GoogleSignInAccount account) {
        getBridge().execute(() -> {
            try {
                String scopeString = "oauth2:" + DRIVE_APPDATA_SCOPE;
                String token = GoogleAuthUtil.getToken(getContext(), account.getAccount(), scopeString);

                JSObject ret = new JSObject();
                ret.put("accessToken", token);
                ret.put("email", account.getEmail() != null ? account.getEmail() : "");
                ret.put("name", account.getDisplayName() != null ? account.getDisplayName() : (account.getEmail() != null ? account.getEmail() : "Google User"));
                ret.put("picture", account.getPhotoUrl() != null ? account.getPhotoUrl().toString() : "");
                ret.put("id", account.getId() != null ? account.getId() : "");

                call.resolve(ret);
            } catch (UserRecoverableAuthException recoverable) {
                Log.i(TAG, "User interaction required for Drive permission consent dialog");
                Intent recoveryIntent = recoverable.getIntent();
                startActivityForResult(call, recoveryIntent, "handleRecoverableAuth");
            } catch (GoogleAuthException | IOException e) {
                Log.e(TAG, "Failed to retrieve access token via GoogleAuthUtil", e);
                call.reject("Failed to retrieve Google Drive access token: " + e.getMessage(), "AUTH_FAILED");
            }
        });
    }

    @ActivityCallback
    private void handleRecoverableAuth(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() == Activity.RESULT_OK) {
            GoogleSignInAccount account = GoogleSignIn.getLastSignedInAccount(getContext());
            if (account != null) {
                acquireAccessToken(call, account);
            } else {
                call.reject("Account not found after permission confirmation", "AUTH_FAILED");
            }
        } else {
            call.reject("Permission to access Google Drive appDataFolder was denied by the user", "PERMISSION_DENIED");
        }
    }

    @PluginMethod
    public void getAccessToken(PluginCall call) {
        GoogleSignInAccount account = GoogleSignIn.getLastSignedInAccount(getContext());
        if (account == null) {
            call.reject("No signed in Google account found on device", "NOT_SIGNED_IN");
            return;
        }
        acquireAccessToken(call, account);
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        String token = call.getString("accessToken");
        getBridge().execute(() -> {
            if (token != null && !token.trim().isEmpty()) {
                try {
                    GoogleAuthUtil.clearToken(getContext(), token.trim());
                } catch (Exception e) {
                    Log.w(TAG, "GoogleAuthUtil.clearToken error: " + e.getMessage());
                }
            }

            try {
                GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).build();
                GoogleSignInClient client = GoogleSignIn.getClient(getActivity(), gso);
                client.signOut().addOnCompleteListener(getActivity(), task -> call.resolve());
            } catch (Exception e) {
                Log.w(TAG, "GoogleSignInClient.signOut error: " + e.getMessage());
                call.resolve();
            }
        });
    }
}
