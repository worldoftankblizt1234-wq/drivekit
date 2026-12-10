package vn.duongviet.overlay;

import android.app.Activity;
import android.os.CancellationSignal;

import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;

import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import java.util.concurrent.Executors;

/**
 * Dang nhap Google goc cua Android (Credential Manager):
 * bam nut la hien bang chon tai khoan cua he thong, khong qua trinh duyet,
 * tra ve ID token de web dang nhap Firebase bang signInWithCredential.
 */
public class GoogleSignInHelper {

    // Web client ID cua du an Firebase drivekit-c88ef (oauth_client loai 3
    // trong google-services.json). Day la ma dinh danh cong khai, khong phai mat khau.
    public static final String WEB_CLIENT_ID =
        "1073887619343-q98rnu6neqefgl08tdt44lfqhj45n6vn.apps.googleusercontent.com";

    public interface Callback {
        void onToken(String idToken);
        void onError(String code, String message);
    }

    public static void signIn(Activity activity, Callback cb) {
        if (activity == null) {
            cb.onError("no-activity", "Khong co man hinh de mo bang chon tai khoan");
            return;
        }
        activity.runOnUiThread(() -> {
            try {
                CredentialManager cm = CredentialManager.create(activity);
                GetGoogleIdOption option = new GetGoogleIdOption.Builder()
                    .setServerClientId(WEB_CLIENT_ID)
                    .setFilterByAuthorizedAccounts(false)
                    .setAutoSelectEnabled(false)
                    .build();
                GetCredentialRequest request = new GetCredentialRequest.Builder()
                    .addCredentialOption(option)
                    .build();
                cm.getCredentialAsync(activity, request, new CancellationSignal(),
                    Executors.newSingleThreadExecutor(),
                    new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                        @Override
                        public void onResult(GetCredentialResponse response) {
                            try {
                                Credential cred = response.getCredential();
                                if (cred instanceof CustomCredential
                                        && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(cred.getType())) {
                                    GoogleIdTokenCredential g = GoogleIdTokenCredential.createFrom(cred.getData());
                                    cb.onToken(g.getIdToken());
                                } else {
                                    cb.onError("unexpected-credential", "Loai chung chi khong phai Google ID token");
                                }
                            } catch (Exception e) {
                                cb.onError("parse-error", String.valueOf(e.getMessage()));
                            }
                        }

                        @Override
                        public void onError(GetCredentialException e) {
                            if (e instanceof GetCredentialCancellationException) {
                                cb.onError("cancelled", "Nguoi dung da huy chon tai khoan");
                            } else if (e instanceof NoCredentialException) {
                                cb.onError("no-credential", "May chua co tai khoan Google nao");
                            } else {
                                cb.onError("credential-error", String.valueOf(e.getMessage()));
                            }
                        }
                    });
            } catch (Exception e) {
                cb.onError("exception", String.valueOf(e.getMessage()));
            }
        });
    }

    public static void signOut(Activity activity) {
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            try {
                CredentialManager cm = CredentialManager.create(activity);
                cm.clearCredentialStateAsync(new ClearCredentialStateRequest(),
                    new CancellationSignal(), Executors.newSingleThreadExecutor(),
                    new CredentialManagerCallback<Void, ClearCredentialException>() {
                        @Override public void onResult(Void result) {}
                        @Override public void onError(ClearCredentialException e) {}
                    });
            } catch (Exception ignored) {}
        });
    }
}
