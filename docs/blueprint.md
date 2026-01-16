Technical Blueprint for the Native-Grade Conversion of the 'Purpose' Application into a Telegram Mini App on Android
====================================================================================================================

1\. Strategic Overview and Ecosystem Analysis
---------------------------------------------

### 1.1 The Paradigm Shift to Integrated Mini Apps

The digital application landscape is currently undergoing a significant structural transformation, moving away from the isolated "app store" model towards integrated "super-app" ecosystems. Telegram, with its massive user base approaching one billion active monthly users, stands at the forefront of this shift through its Telegram Mini Apps (TMA) platform.1 For the 'Purpose' React application, the transition to a TMA is not merely a deployment decision but a fundamental architectural evolution. It represents a move from a transient web interaction to a persistent, native-feeling utility embedded within the user's daily digital routine.

The release of Telegram Bot API 8.0 has served as a watershed moment for this ecosystem. Previously, Mini Apps—especially on the Android platform—were constrained by rigid user interface (UI) chrome, such as persistent headers and bottom bars, which betrayed their web-based origins and broke user immersion. The introduction of advanced capabilities, specifically programmatic full-screen control, granular safe-area management, and "Add to Home Screen" functionality, has effectively closed the gap between web-based Mini Apps and native Android applications.2

### 1.2 Defining "Native-Grade" on Android

In the context of the 'Purpose' application's conversion, the term "native-grade" is defined by specific technical and experiential criteria that distinguish high-quality software from generic web wrappers. On the Android platform, this distinction is particularly rigorous due to the diversity of hardware and the operating system's specific navigation paradigms.

A native-grade experience implies:

1.  **Absolute Viewport Control:** The elimination of the "sheet" metaphor where the app only partially covers the screen. The application must command the entire pixel matrix of the display, hiding system bars and Telegram interface elements to foster total immersion.5
    
2.  **Physical Awareness:** The application interface must intelligently flow around physical device characteristics such as camera notches, pinholes, and rounded corners, as well as software constraints like the Android gesture navigation handle. This requires precise, dynamic injection of padding based on real-time hardware data.7
    
3.  **Tactile Response:** Interactions must be confirmed not just visually but physically, utilizing the device's vibration motor to provide haptic feedback that mimics the mechanical resistance of native UI components.9
    
4.  **Persistence:** The application must escape the confinement of the chat list, offering a direct entry point from the device launcher, thereby elevating its status to that of a "first-class citizen" on the user's OS.10
    

This report outlines a rigorous implementation strategy for achieving these standards using the @telegram-apps/sdk-react library. It dissects the technical requirements for converting the 'Purpose' app, addressing the specific complexities of the Android ecosystem, and detailing the React architecture required to synchronize the application state with the Telegram client's native shell.

2\. Architectural Foundations: The @telegram-apps/sdk-react Bridge
------------------------------------------------------------------

### 2.1 The Communication Layer

The core challenge in building a Telegram Mini App lies in the isolation of the execution environment. The 'Purpose' application runs within a standard WebView, which is sandboxed from the host Telegram application. To access native features like the gyroscope, haptic motor, or full-screen controls, the application must communicate across this bridge using a specific protocol, primarily relying on postEvent messaging.12

The @telegram-apps/sdk-react library acts as the essential abstraction layer over this low-level communication. It does not merely relay messages; it maintains a synchronized state store that mirrors the native client's status within the React component tree. This allows developers to interact with native features using declarative React hooks rather than imperative event listeners, ensuring that the UI remains consistent with the underlying platform state.13

### 2.2 The SDKProvider Pattern

The implementation of the 'Purpose' app must begin with the instantiation of the SDKProvider. This component is the architectural bedrock, responsible for "hydrating" the application with data from the Telegram client immediately upon launch.

When the SDKProvider mounts, it initiates a handshake with the Telegram client. It parses the initData string from the URL hash—which contains cryptographic proofs of the user's identity and theme settings—and establishes the event listeners required to listen for state changes, such as viewport resizing or theme toggling.13

For the 'Purpose' application, the provider setup is not trivial. It requires configuring options that determine how the SDK handles the lack of a Telegram environment during development. The provider should be wrapped around the root component of the application hierarchy to ensure that all subsequent components, from the router to leaf UI elements, have access to the SDK context.

**Table 1: Critical SDK Context Providers and Their Roles**

**Provider/HookFunctionality in 'Purpose' AppData Source**SDKProviderGlobal initialization and context management.window.Telegram.WebAppuseMiniAppAccess to core app lifecycle (close, ready) and UI chrome.web\_app\_setup\_closing\_behavioruseViewportReal-time dimensions, safe areas, and expansion state.viewport\_changed eventuseThemeParamsUser's color palette for native theming.theme\_changed eventuseHapticFeedbackMethods to trigger vibration.web\_app\_trigger\_haptic\_feedback

### 2.3 Development Environment Simulation

A significant hurdle in developing native-feeling apps is the disparity between the development environment (typically a desktop browser like Chrome) and the production environment (Telegram on Android). Native features like requestFullscreen, safeAreaInset, and addToHomeScreen are non-functional in a standard browser.15

To mitigate this, the 'Purpose' application architecture must implement a robust mocking strategy using mockTelegramEnv. This function, provided by the SDK, injects a simulated Telegram environment into the global window object.

The implementation strategy involves a conditional check at the application entry point. By utilizing the isTMA utility or checking for the existence of initData, the application can determine if it is running in a development context. If so, it should execute mockTelegramEnv, populating it with realistic Android parameters:

*   **Theme:** Simulate both dark and light modes to test adaptive UI.
    
*   **Platform:** Explicitly set the platform to 'android' to trigger Android-specific logic in the SDK.
    
*   **Viewport:** Mock dimensions consistent with common Android devices (e.g., 390x844 px) and simulate safe area insets to verify layout resilience.1
    

This mocking is critical for the "Add to Home Screen" feature, as the checkHomeScreenStatus method will invariably return unsupported in a desktop browser unless specifically mocked to return missed or added, allowing developers to style and test the installation prompts without constant device deployment.

3\. Mastering the Android Viewport: Achieving Full-Screen Immersion
-------------------------------------------------------------------

### 3.1 The BottomSheet Constraint vs. Full-Screen Aspirations

Historically, Telegram Mini Apps on mobile devices were presented within a "BottomSheet"—a partial-height pane that slides up from the bottom of the screen. While this interface is familiar to Telegram users, it is detrimental to the "native app" feel for a complex application like 'Purpose'. The BottomSheet retains the Telegram chat background in the upper portion of the screen, creating a visual disconnect, and introduces gesture conflicts where a downward swipe might inadvertently close the application.5

Bot API 8.0 introduced the capability to break free from this paradigm via the requestFullscreen method. Implementing this in the 'Purpose' app is the single most effective step toward native-grade immersion.

### 3.2 Implementation Mechanics of Full-Screen Mode

The transition to full-screen mode on Android is an asynchronous process involving the Viewport component. The 'Purpose' app must execute a precise sequence of operations during its initialization phase to stabilize the view.

1.  **Mounting:** The Viewport component must be mounted to begin receiving data.
    
2.  **Expansion:** Before requesting full screen, the app should call viewport.expand(). This maximizes the height of the BottomSheet to the top of the screen. While distinct from full-screen mode, expansion is a prerequisite state for stable rendering on many Android clients.14
    
3.  **Fullscreen Request:** The application then invokes viewport.requestFullscreen(). This command instructs the Telegram client to hide its own navigation headers and the bottom input bar, effectively handing over the entire screen real estate to the 'Purpose' application.6
    

This sequence manages the visual "jump" that can occur if the app renders before the viewport is resized. By leveraging the viewport.isStable property, the 'Purpose' app can display a splash screen or loading skeleton until the viewport dimensions have settled into their full-screen state, ensuring a smooth, glitch-free launch.

### 3.3 Orientation Management on Android

Native Android applications typically define their supported orientations in the manifest file. For a Mini App, this control is dynamic. The 'Purpose' app must explicitly manage orientation to prevent layout breakage.

On Android devices, the WebView container can be rotated by the system. If the 'Purpose' app is designed primarily for portrait usage, allowing rotation can lead to safe-area miscalculations and layout thrashing. The SDK provides viewport.lockOrientation('portrait'). Invoking this method locks the Mini App's container to portrait mode, overriding the user's system-wide auto-rotate setting specifically for this app session.6

Conversely, if 'Purpose' supports landscape mode (e.g., for data visualization or media playback), the app must be engineered to respond to dynamic safe area changes. The SDK's bindViewportCSSVars method becomes critical here, as it automatically updates CSS variables like --tg-viewport-height when the device rotates, allowing the layout to adapt instantly via CSS media queries without heavy JavaScript re-rendering.

### 3.4 Disabling Vertical Swipe Gestures

A distinct characteristic of the Telegram Android client is the "pull-to-close" gesture associated with the BottomSheet. Even in full-screen mode, this gesture detection remains active by default. For an application like 'Purpose', which likely involves vertical scrolling through lists or content, this poses a significant usability risk.

To achieve a truly native feel, the app must disable this behavior using the miniApp.setHeaderColor() or simpler disableVerticalSwipes() methods introduced in recent API versions. Disabling vertical swipes forces the user to navigate using the application's internal controls or the hardware back button, mimicking the interaction model of a standalone Android APK. This signals to the user that they are "inside" the application, not just previewing content.3

4\. Safe Area Awareness: Navigating the Android Hardware Landscape
------------------------------------------------------------------

### 4.1 The Challenge of Android Fragmentation

Unlike the relatively standardized iOS hardware ecosystem, Android devices present a chaotic array of display configurations. Screens may feature pinhole cameras in the center or corner, wide notches, "waterfall" curved edges, and software-based gesture navigation bars of varying heights. A "native-feeling" app must acknowledge these physical intrusions and flow content around them, rather than being "letterboxed" or having UI elements obscured.

Bot API 8.0 addressed this by exposing precise safeAreaInset data. However, applying this correctly requires a nuanced understanding of how Telegram reports these values versus how standard mobile browsers report them.2

### 4.2 Distinguishing Safe Area Types

The SDK provides access to two distinct sets of data regarding safe areas:

1.  **safeAreaInset:** This reflects the physical constraints of the device screen (e.g., the height of the status bar, the width of a side notch in landscape).
    
2.  **contentSafeAreaInset:** This reflects the safe area within the Telegram container itself. In standard modes, this accounts for Telegram's headers. In full-screen mode, this value aligns closely with the device's physical safe area but remains the authoritative source for where content can be safely placed without risk of overlap by transient UI elements.3
    

For the 'Purpose' app, the contentSafeAreaInset is the primary metric for layout logic. The app must ensure that interactive elements (buttons, inputs) are never placed outside this rectangle, while background elements (colors, images) should extend to the edges of the viewport (viewport.width and viewport.height) to create a boundless, immersive effect.

### 4.3 The CSS Variable Integration Strategy

Relying on JavaScript to calculate padding for every component is inefficient and can lead to visual lag. The superior approach is to leverage the CSS integration provided by @telegram-apps/sdk-react.

The function bindViewportCSSVars is pivotal. It extracts the numerical values from the native client and injects them into the document's root style as CSS variables.

However, a critical insight derived from the research is that the standard CSS environment variables—env(safe-area-inset-top)—often fail or return 0 within the Android WebView of Telegram.8 This is because the WebView itself is often a rectangle that sits behind the status bar, leading the browser engine to believe there are no insets.

Therefore, the 'Purpose' app cannot rely on standard CSS env() variables. Instead, it must utilize the custom variables generated by the SDK, such as --tg-viewport-content-safe-area-inset-top and --tg-viewport-content-safe-area-inset-bottom.

**Implementation Pattern:**

1.  **Binding:** The root React component calls bindViewportCSSVars(viewport) inside a useEffect hook.
    
2.  **Consumption:** Global CSS styles are updated to use these variables:
    

.app-container {

padding-top: var(--tg-viewport-content-safe-area-inset-top);

padding-bottom: var(--tg-viewport-content-safe-area-inset-bottom);

padding-left: var(--tg-viewport-content-safe-area-inset-left);

padding-right: var(--tg-viewport-content-safe-area-inset-right);

}

3\. \*\*Fallback:\*\* To support older API versions where these variables might not be populated, the CSS \`max()\` function should be used:css

padding-top: max(var(--tg-viewport-content-safe-area-inset-top, 0px), 16px);

\`\`\`

This ensures a minimum safe padding (e.g., 16px) even if the API fails to report the notch height.

### 4.4 The Android Navigation Bar Dilemma

A subtle yet jarring issue on Android is the background color of the system navigation bar (the area at the bottom of the screen housing the gesture handle or back/home buttons). By default, this may render as a solid black or white strip, clashing with the app's theme.

Bot API 7.10 introduced the miniApp.setBottomBarColor() method. For 'Purpose' to feel native, it must dynamically set this color.

*   If the app uses a bottom tab bar, setBottomBarColor should match the tab bar's background color.
    
*   If the app is a scrolling list, it should match the general background color.
    

This small detail eliminates the "web page inside a frame" aesthetic, blending the app seamlessly into the bottom of the physical device.3

5\. Persistent Engagement: The "Add to Home Screen" Feature
-----------------------------------------------------------

### 5.1 The Retention Challenge

One of the historical weaknesses of Bots and Mini Apps has been friction in re-engagement. Users had to open Telegram, scroll through chats, find the bot, and launch the app. Native apps, by contrast, live on the home screen. Bot API 8.0 resolves this by allowing Mini Apps to prompt the user to add a dedicated shortcut icon to their device launcher.11

### 5.2 Capability Detection and UX Flow

The implementation of "Add to Home Screen" in the 'Purpose' app must be defensive and state-aware. The feature is not universally supported; it depends on the Android version, the launcher, and the Telegram client version.

The SDK provides the checkHomeScreenStatus() method, which returns one of four states:

*   unsupported: The feature is unavailable. The UI element for installation should be completely hidden.
    
*   unknown: The status cannot be verified. This is common on certain OEM Android skins (e.g., MIUI, ColorOS). In this case, the app should optimistically show the button.
    
*   missed: The icon is confirmed to be missing. The app should prompt the user.
    
*   added: The icon is already present. The prompt should be hidden to avoid annoying the user.10
    

Strategic Implementation:

The 'Purpose' app should not simply call addToHomeScreen() on mount. This behavior mirrors "permission fatigue" and often leads to dismissal. Instead, the app should adopt a "Contextual Promotion" strategy. The option to add to the home screen should be presented:

1.  **Passive:** As an item in the app's internal settings menu.
    
2.  **Active:** Via a customized bottom sheet or modal that appears only after the user has completed a meaningful action (e.g., "Goal Created" or "Session Finished"). This associates the installation with value delivery.
    

### 5.3 Event-Driven Feedback Loop

When the user accepts the prompt, the Android system handles the creation of the shortcut. The Mini App can listen for the homeScreenAdded event to verify success.

Upon receiving this event, the 'Purpose' app should trigger a positive reinforcement loop. This could be a visual celebration (confetti), a toast notification ("App installed successfully"), or even unlocking a specific feature. This closes the feedback loop and confirms to the user that the action had a tangible effect. Note that on some Android versions, this event might be delayed or suppressed, so the UI should not block critical workflows waiting for it.15

6\. Theming and Visual Synchronization
--------------------------------------

### 6.1 Adaptive Color Schemas

A native app respects the user's system preferences for light or dark mode. A Telegram Mini App must go a step further and respect the _Telegram_ theme, which might be distinct from the system theme.

The SDK exposes themeParams, a rich object containing the user's current palette (bg\_color, text\_color, hint\_color, button\_color, etc.).21 The 'Purpose' app must utilize bindThemeParamsCSSVars to map these directly to CSS variables.

Design Token Strategy:

The React application's styling system (e.g., Styled Components, Tailwind, or CSS Modules) should be configured to consume these variables as its foundational design tokens.

*   **Backgrounds:** var(--tg-theme-bg-color) and var(--tg-theme-secondary-bg-color).
    
*   **Text:** var(--tg-theme-text-color) and var(--tg-theme-hint-color).
    
*   **Actions:** var(--tg-theme-button-color) and var(--tg-theme-button-text-color).
    

This ensures that if a user switches their Telegram theme from "Day" to "Night" or applies a custom color tint, the 'Purpose' app adapts instantly, reinforcing the perception that it is an integral part of the Telegram interface.

### 6.2 The Container Chrome

Beyond the app's internal content, the container itself (the "chrome") must be styled. The miniApp component allows control over the headerColor and backgroundColor.

*   **headerColor:** This affects the status bar area on Android in full-screen mode. It should be synchronized with the app's header background to create a seamless blend.
    
*   **backgroundColor:** This sets the color of the webview's overscroll area. If a user pulls down on the content (rubber-banding), seeing a white background in a dark-themed app breaks immersion. Setting this to match --tg-theme-bg-color maintains the illusion of solidity.3
    

7\. Tactile Feedback: The Missing Sensory Link
----------------------------------------------

### 7.1 The Psychology of Haptics

Web applications generally feel "flat" because interactions lack physical resistance. Native Android apps use the device's vibration motor to provide subtle confirmation of clicks, scrolls, and errors. To feel native, the 'Purpose' app must implement this sensory layer.

### 7.2 The HapticFeedback API

The Telegram SDK provides a HapticFeedback class that abstracts the underlying Taptic/Vibration Engine commands. It offers three distinct categories of feedback, which should be applied semantically within the 'Purpose' app.9

**Table 2: Haptic Feedback Implementation Strategy**

**Feedback TypeMethodUX Scenario in 'Purpose'Impact (Light)**impactOccurred('light')Tapping secondary buttons, toggling switches, or tab navigation.**Impact (Medium)**impactOccurred('medium')Primary actions (e.g., "Save Goal", "Confirm").**Impact (Heavy)**impactOccurred('heavy')Destructive actions (e.g., "Delete Item") or significant state changes.**Notification (Success)**notificationOccurred('success')Completion of an async operation (e.g., data saved to server).**Notification (Error)**notificationOccurred('error')Form validation failure or network error.**Selection**selectionChanged()Movement of a slider, picker wheel, or carousel swipe.

### 7.3 Integration with React

The best practice is to utilize the useHapticFeedback hook. This should be integrated into a generic Button or Touchable component within the app's UI library. By adding the haptic trigger to the base component, the entire application gains tactile responsiveness without repetitive code in every feature component.22

8\. Detailed Implementation Roadmap
-----------------------------------

### 8.1 Step 1: SDK Initialization and Provider Setup

The implementation begins at the root of the React application. The SDKProvider must be the top-level wrapper.

JavaScript

Plain textANTLR4BashCC#CSSCoffeeScriptCMakeDartDjangoDockerEJSErlangGitGoGraphQLGroovyHTMLJavaJavaScriptJSONJSXKotlinLaTeXLessLuaMakefileMarkdownMATLABMarkupObjective-CPerlPHPPowerShell.propertiesProtocol BuffersPythonRRubySass (Sass)Sass (Scss)SchemeSQLShellSwiftSVGTSXTypeScriptWebAssemblyYAMLXML`   import { SDKProvider } from '@telegram-apps/sdk-react';  export const Root = () => (  );   `

### 8.2 Step 2: Global Effect Hook for Environment Setup

Inside the App component, a generic useEffect hook manages the initial handshake. This hook is responsible for:

1.  **Binding Variables:** Calling bindMiniAppCSSVars, bindThemeParamsCSSVars, and bindViewportCSSVars to populate the CSS environment.
    
2.  **Mounting Components:** Asynchronously mounting miniApp and viewport.
    
3.  **Configuring Chrome:** Setting the header and bottom bar colors.
    

JavaScript

Plain textANTLR4BashCC#CSSCoffeeScriptCMakeDartDjangoDockerEJSErlangGitGoGraphQLGroovyHTMLJavaJavaScriptJSONJSXKotlinLaTeXLessLuaMakefileMarkdownMATLABMarkupObjective-CPerlPHPPowerShell.propertiesProtocol BuffersPythonRRubySass (Sass)Sass (Scss)SchemeSQLShellSwiftSVGTSXTypeScriptWebAssemblyYAMLXML`   const miniApp = useMiniApp();  const viewport = useViewport();  const themeParams = useThemeParams();  useEffect(() => {    // Bind all CSS variables for native styling    bindMiniAppCSSVars(miniApp, themeParams);    bindThemeParamsCSSVars(themeParams);    if (viewport) {      bindViewportCSSVars(viewport);      viewport.expand(); // Ensure max height    }  }, [miniApp, viewport, themeParams]);   `

### 8.3 Step 3: Implementing Full-Screen Logic

A specific check is required for the full-screen transition. This should be guarded to ensure the viewport is actually mounted and stable.

JavaScript

Plain textANTLR4BashCC#CSSCoffeeScriptCMakeDartDjangoDockerEJSErlangGitGoGraphQLGroovyHTMLJavaJavaScriptJSONJSXKotlinLaTeXLessLuaMakefileMarkdownMATLABMarkupObjective-CPerlPHPPowerShell.propertiesProtocol BuffersPythonRRubySass (Sass)Sass (Scss)SchemeSQLShellSwiftSVGTSXTypeScriptWebAssemblyYAMLXML`   useEffect(() => {    const enforceFullScreen = async () => {      if (viewport &&!viewport.isFullscreen) {        await viewport.requestFullscreen();      }    };    enforceFullScreen();  }, [viewport]);   `

### 8.4 Step 4: Building the "Add to Home Screen" Component

This component encapsulates the logic for checking support and triggering the prompt.

JavaScript

Plain textANTLR4BashCC#CSSCoffeeScriptCMakeDartDjangoDockerEJSErlangGitGoGraphQLGroovyHTMLJavaJavaScriptJSONJSXKotlinLaTeXLessLuaMakefileMarkdownMATLABMarkupObjective-CPerlPHPPowerShell.propertiesProtocol BuffersPythonRRubySass (Sass)Sass (Scss)SchemeSQLShellSwiftSVGTSXTypeScriptWebAssemblyYAMLXML`   export const InstallPrompt = () => {    const [canInstall, setCanInstall] = useState(false);    useEffect(() => {      checkHomeScreenStatus().then((status) => {        setCanInstall(status === 'missed' |  | status === 'unknown');      });    },);    const handleInstall = () => {      addToHomeScreen();    };    if (!canInstall) return null;    return (        Add 'Purpose' to Home Screen    );  };   `

### 8.5 Step 5: Handling the Android Back Button

Native Android navigation relies on the hardware back button. Telegram intercepts this. The 'Purpose' app must interact with the BackButton component from the SDK to integrate with the React Router.

*   **Logic:** When the router location is not root (/), call BackButton.show().
    
*   **Listener:** Attach a listener to back\_button\_pressed that triggers router.goBack().
    
*   **Cleanup:** When at the root, call BackButton.hide() to allow the user to exit the Mini App via the hardware button.
    

9\. Challenges and Edge Case Management
---------------------------------------

### 9.1 API Versioning and Backward Compatibility

The features discussed (Full Screen, Safe Area Insets, Home Screen) are specific to Bot API 8.0 and later. The 'Purpose' app will inevitably be opened on older clients. The implementation must use the miniApp.isVersionAtLeast('8.0') check.

*   **Scenario:** A user on an old Telegram build opens the app.
    
*   **Fallback:** The requestFullscreen call will fail or be ignored. The app should detect this and revert to a standard layout that does not rely on safeAreaInset variables (falling back to standard CSS padding). The "Add to Home Screen" button should be hidden.
    

### 9.2 The "Double Header" Issue

In some transition states, specifically on Android, the app might display its own header _and_ the Telegram header before the full-screen request processes. To prevent this visual glitch, the app should render a loading state or a solid background color that matches the Telegram theme until viewport.isFullscreen returns true.

10\. Conclusion
---------------

Converting the 'Purpose' application into a native-feeling Telegram Mini App on Android is a multidimensional engineering task. It moves beyond simple web development into the realm of platform integration. By rigorously implementing viewport stabilization for full-screen immersion, utilizing dynamic safeAreaInset binding to respect Android's diverse hardware, and deploying the addToHomeScreen feature for persistent access, the application can transcend the limitations of a typical WebView.

The utilization of @telegram-apps/sdk-react provides the necessary type safety and state management to handle these complex asynchronous interactions. However, success lies in the details: the precise timing of the full-screen request, the fallback logic for safe areas, and the subtle use of haptic feedback. When executed according to this blueprint, the 'Purpose' app will offer an experience indistinguishable from a native Android application, combining the frictionless distribution of Telegram with the immersion and performance of native software.
<header>Table 2: Haptic Feedback Implementation Strategy</header>

<table>
  <thead>
    <tr>
      <th>Feedback Type</th>
      <th>Method</th>
      <th>UX Scenario in 'Purpose'</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Impact (Light)</td>
      <td><code>impactOccurred('light')</code></td>
      <td>Tapping secondary buttons, toggling switches, or tab navigation.</td>
    </tr>
    <tr>
      <td>Impact (Medium)</td>
      <td><code>impactOccurred('medium')</code></td>
      <td>Primary actions (e.g., "Save Goal", "Confirm").</td>
    </tr>
    <tr>
      <td>Impact (Heavy)</td>
      <td><code>impactOccurred('heavy')</code></td>
      <td>Destructive actions (e.g., "Delete Item") or significant state changes.</td>
    </tr>
    <tr>
      <td>Notification (Success)</td>
      <td><code>notificationOccurred('success')</code></td>
      <td>Completion of an async operation (e.g., data saved to server).</td>
    </tr>
    <tr>
      <td>Notification (Error)</td>
      <td><code>notificationOccurred('error')</code></td>
      <td>Form validation failure or network error.</td>
    </tr>
    <tr>
      <td>Selection</td>
      <td><code>selectionChanged()</code></td>
      <td>Movement of a slider, picker wheel, or carousel swipe.</td>
    </tr>
  </tbody>
</table>

<footer>Export to Sheets</footer>
# Table 1: Critical SDK Context Providers and Their Roles

<table>
<thead>
<tr>
<th>Provider/Hook</th>
<th>Functionality in 'Purpose'</th>
<th>Data Source</th>
</tr>
</thead>
<tbody>
<tr>
<td>SDKProvider</td>
<td>Global initialization and context management.</td>
<td>window.Telegram.WebApp</td>
</tr>
<tr>
<td>useMiniApp</td>
<td>Access to core app lifecycle (close, ready) and UI chrome.</td>
<td>web_app_setup_closing_behavior</td>
</tr>
<tr>
<td>useViewport</td>
<td>Real-time dimensions, safe areas, and expansion state.</td>
<td>viewport_changed event</td>
</tr>
<tr>
<td>useThemeParams</td>
<td>User's color palette for native theming.</td>
<td>theme_changed event</td>
</tr>
<tr>
<td>useHapticFeedback</td>
<td>Methods to trigger vibration.</td>
<td>web_app_trigger_haptic_feedback</td>
</tr>
</tbody>
</table>

<img>Export to Sheets icon</img> Export to Sheets <img>Download icon</img>