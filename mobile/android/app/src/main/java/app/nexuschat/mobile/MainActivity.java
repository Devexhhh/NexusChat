package app.nexuschat.mobile;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AlertDialog;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /**
     * Asks the page first. A chat room cancels this event and shows its own "Leave room?"
     * prompt, so Back never drops someone out of a conversation.
     */
    private static final String ASK_PAGE_JS =
        "(function(){try{var e=new CustomEvent('nexus:back',{cancelable:true});" +
        "window.dispatchEvent(e);return e.defaultPrevented;}catch(_){return false;}})()";

    private AlertDialog exitDialog;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Without this, Android's Back closes the app outright and the page never hears about it.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                onBack();
            }
        });
    }

    private void onBack() {
        if (exitDialog != null && exitDialog.isShowing()) {
            exitDialog.dismiss();
            return;
        }
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView == null) {
            confirmExit();
            return;
        }
        webView.evaluateJavascript(ASK_PAGE_JS, result -> {
            if ("true".equals(result)) return; // the page handled it
            if (webView.canGoBack()) {
                webView.goBack();
            } else {
                confirmExit();
            }
        });
    }

    private void confirmExit() {
        if (isFinishing()) return;
        exitDialog = new AlertDialog.Builder(this, androidx.appcompat.R.style.Theme_AppCompat_Dialog_Alert)
            .setTitle("Close Nexus?")
            .setMessage("If you're in a room, you'll leave it.")
            .setNegativeButton("Stay", (d, w) -> d.dismiss())
            .setPositiveButton("Close", (d, w) -> finish())
            .create();
        exitDialog.show();
    }
}
