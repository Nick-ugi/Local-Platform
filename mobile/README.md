# Mobile

Queenstown Local Platform의 App이다. Web과 같은 Backend API를 쓴다.

- Expo SDK 58 (React Native 0.88, React 19.3), TypeScript
- Expo Router (탭과 화면)
- @rnmapbox/maps (Mapbox 지도), expo-location (현재 위치)
- use-intl (화면 문구, Web의 next-intl과 같은 방식)
- Jest 30 (jest-expo), React Native Testing Library 14

화면 구조는 [Information Architecture v1](../docs/02-information-architecture.md)의 App, 배치는 [Wireframe v1](../docs/04-wireframe.md)의 a-map, a-explore를 기준으로 한다.

## Expo Go로는 열 수 없다

지도(`@rnmapbox/maps`)에 네이티브 코드가 있어서 Expo Go 앱에서는 돌지 않는다. 이 앱의 **개발 빌드**(development build)를 에뮬레이터에 설치해서 쓴다. 한 번 설치하면 코드를 고칠 때마다 다시 빌드할 필요는 없다(JS는 Metro가 바로 보내준다). 네이티브 설정(`app.config.ts`, 네이티브 라이브러리)을 바꿨을 때만 다시 빌드한다.

## 필요한 것 (Windows)

- Node 24
- **Android Studio**: Android SDK와 에뮬레이터
  - Device Manager에서 에뮬레이터를 하나 만든다. Google Play가 있는 최근 API 이미지를 고른다.
- **JDK 17 또는 21**: Android Studio에 들어 있는 JBR은 버전을 확인하고 쓴다(`"C:\Program Files\Android\Android Studio\jbr\bin\java" -version`). 25 이상이면 빌드가 실패한다(아래 "자주 나는 문제").
- 환경 변수
  - `JAVA_HOME`: JDK 경로
  - `ANDROID_HOME`: SDK 경로(보통 `%LOCALAPPDATA%\Android\Sdk`)
  - `PATH`에 `%ANDROID_HOME%\platform-tools`
- Backend가 떠 있어야 Marker가 나온다. [backend/README.md](../backend/README.md)를 본다.

iOS는 macOS에서만 빌드할 수 있다. Windows에서는 iOS Simulator도 쓸 수 없다.

## 설치

저장소 루트에서 한 번 실행한다. `shared`, `web`, `mobile`이 함께 설치된다.

```bash
npm install
```

새 Expo 라이브러리는 `mobile`에서 `npx expo install <이름>`으로 더한다. SDK 58과 맞는 버전을 고른다.

## 환경 변수

`mobile/.env.example`을 `mobile/.env.local`로 복사해 값을 넣는다. 이 파일은 커밋하지 않는다.

| 이름 | 기본값 | 뜻 |
|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | `http://10.0.2.2:8080` | Backend 주소. 에뮬레이터 안의 `localhost`는 에뮬레이터 자신이고, `10.0.2.2`가 PC다. |
| `EXPO_PUBLIC_MAPBOX_TOKEN` | 없음 | Mapbox 공개 토큰(`pk.`). Web과 같은 것을 쓴다. 없으면 지도 자리에 "The map isn't available right now."가 나온다. |
| `EXPO_PUBLIC_SITE_URL` | `http://localhost:3001` | Web의 주소. 상세의 Share는 App이 아니라 이 주소의 Web 페이지를 공유하고, More의 Privacy Policy와 Terms of Use는 이 주소의 `/privacy`, `/terms`를 브라우저로 연다. |
| `EXPO_PUBLIC_CONTACT_EMAIL` | 없음 | 운영자 이메일. Place 상세의 "Suggest an edit"가 이 주소로 메일을 쓴다. 없거나 주소 모양이 아니면 링크를 숨긴다. |

- 값은 JS를 묶을 때 들어간다. 바꾸면 `npm start`를 다시 띄운다.
- `EXPO_PUBLIC_`으로 시작하는 값은 앱 안에 그대로 보인다. 비밀 값을 넣지 않는다.
- Mapbox의 다운로드용 비밀 토큰은 필요 없다.

## 실행

에뮬레이터를 먼저 켠다(Android Studio → Device Manager → ▶). 그다음 `mobile`에서:

```bash
# 처음, 그리고 네이티브 설정을 바꿨을 때: 개발 빌드를 만들어 에뮬레이터에 설치하고 연다
npm run android

# 그 뒤로는: Metro만 띄운다. 에뮬레이터의 앱이 여기에 붙는다
npm start
```

`npm run android`는 `android/` 폴더를 `app.config.ts`에서 만들어 빌드한다. 처음에는 Gradle이 내려받는 것이 많아 오래 걸린다. `android/`는 생성물이라 커밋하지 않고, 손으로 고치지 않는다(설정은 `app.config.ts`에).

개발 빌드에서만 Backend를 http로 부를 수 있다(`usesCleartextTraffic`). 배포용 빌드는 `APP_VARIANT=production`으로 만들고 https만 쓴다.

### 에뮬레이터의 위치 바꾸기

에뮬레이터 옆의 `⋯`(Extended controls) → Location에서 위도와 경도를 넣고 **Set location**을 누른다.

- Queenstown 중심: `-45.0312`, `168.6626`
- 서비스 지역 밖을 볼 때: 서울 `37.5665`, `126.9780`

위치를 바꿨는데 앱이 "We couldn't find your location."이라고 하면 에뮬레이터가 아직 새 위치를 내주지 않은 것이다. 에뮬레이터의 Google 지도를 한 번 열어 위치가 잡히는 것을 보고 돌아와 위치 버튼을 누른다. 빠른 설정의 Location이 켜져 있는지도 본다.

### 자주 나는 문제 (Windows)

| 보이는 것 | 이유와 할 일 |
|---|---|
| `Missing script: "android"` | 저장소 루트에서 실행했다. `mobile`에서 실행한다. |
| `SDK location not found`, `adb`를 찾지 못함 | `ANDROID_HOME`이 없다. 시스템 환경 변수에 `%LOCALAPPDATA%\Android\Sdk`를 넣고 터미널(VS Code는 VS Code 자체)을 다시 연다. 지금 창에서만 쓰려면 PowerShell에서 `$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"`. |
| PowerShell에서 `&&`가 안 된다 | Windows PowerShell 5는 `&&`를 모른다. 명령을 한 줄씩 실행한다. |
| `configureCMakeDebug` 실패, `WARNING: A restricted method in java.lang.System has been called` | `JAVA_HOME`이 JDK 25 이상이다(Android Studio의 JBR이 25일 수 있다). 네이티브 라이브러리를 준비하는 도구가 JDK의 경고를 오류로 본다. `JAVA_HOME`을 JDK 17이나 21로 바꾸고 다시 빌드한다. 지금 창에서만: `$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21..."`(설치한 경로). |
| 빌드가 `ninja: error: ... Filename longer than 260 characters`나 `ninja: error: mkdir(...): No such file or directory`로 실패 | C++가 있는 라이브러리(`react-native-reanimated`, `react-native-gesture-handler`)의 빌드 경로가 Windows 한계(260자)를 넘었다. Expo SDK 58은 CMake가 긴 경로를 줄이지 않게 하는데(`CMAKE_OBJECT_PATH_MAX=1024`), Android 기본 CMake(3.22.1)의 Ninja는 긴 경로를 열지 못한다. `app.config.ts`가 `expo.android.cmakeObjectPathMax=255`로 CMake가 긴 경로를 해시로 줄이게 되돌린다(CMake 기본값 250은 release 빌드에서 한 글자 모자란다). `android/gradle.properties`에 이 줄이 없으면 `npx expo prebuild --clean --platform android`로 `android/`를 다시 만든다. |
| 개발 빌드가 "Waking up the server… This can take up to a minute."에서 넘어가지 않음(Android 17 이상) | 처음 열 때 묻는 "근처 기기" 권한을 거부했다. 개발 빌드는 이 묶음의 로컬 네트워크 접근(`ACCESS_LOCAL_NETWORK`)이 있어야 PC의 Backend(`10.0.2.2`)에 닿는다. 설정 → 앱 → Queenstown Local → 권한에서 허용하거나 `adb shell pm grant com.queenstownlocal.app android.permission.ACCESS_LOCAL_NETWORK`. 배포 빌드는 https의 공개 서버를 부르므로 이 권한이 없다. |
| "The map isn't available right now." | `mobile/.env.local`에 `EXPO_PUBLIC_MAPBOX_TOKEN`이 없다. 넣고 `npx expo start --dev-client --clear`. |
| "We couldn't load the map data." | 앱이 Backend에 닿지 못했다. DB(`docker compose up -d db`)와 Backend(`gradlew.bat bootRun`)를 켠다. `bootRun`은 서버가 도는 동안 `80% EXECUTING`에 머문다. 정상이다. |
| "No places in this area." | Backend는 응답했고 그 영역에 공개된 Place가 없다. `backend/seed`의 CSV를 채워 올린다([backend/README.md](../backend/README.md)). |
| 공유한 주소가 `localhost:3001`이다 | `EXPO_PUBLIC_SITE_URL`이 없다. 배포 전에는 그대로 둔다. |

## 테스트와 Lint

```bash
npm test -w mobile
npm run lint -w mobile
npm run typecheck -w mobile
```

저장소 루트에서 `npm test`와 `npm run lint`를 실행하면 `shared`, `web`과 함께 돈다.

## 스토어 준비 (Android)

코드와 설정은 준비되어 있다. 실제 빌드와 제출은 Render 배포로 API 주소가 정해진 뒤에 한다. iOS는 Apple Developer Program 계정이 생긴 뒤에 한다.

이미 된 것:

- 계정 삭제: 앱의 More → Delete account, Web의 `/account/delete`(Google Play에 적을 주소). 즐겨찾기도 함께 지워진다.
- 아이콘과 스플래시: `assets/brand`의 SVG 원본, 호수색 `#0369a1` 배경의 흰 지도 핀.
- 빌드 설정: `eas.json`의 `development`(개발 빌드 APK), `preview`(내부 배포 APK), `production`(Play용 AAB, 버전 코드 자동 증가). `preview`와 `production`은 `APP_VARIANT=production`이라 http를 막는다.
- 권한: 위치(앱을 쓰는 동안)와 인터넷만. 저장소 읽기 · 쓰기, 다른 앱 위에 그리기, 진동, 그리고 expo-secure-store의 생체 인증 라이브러리가 가져오는 지문 · 생체 인증(`USE_BIOMETRIC`, `USE_FINGERPRINT`)은 `app.config.ts`의 `blockedPermissions`로 뺐다. 앱은 SecureStore 값을 지문으로 잠그지 않는다(`requireAuthentication`을 쓰지 않는다).

할 일:

1. [expo.dev](https://expo.dev) 계정을 만들고 `mobile`에서 `npx eas-cli@latest login`, `npx eas-cli@latest init`. `app.config.ts`가 TypeScript라 프로젝트 ID를 자동으로 쓰지 못한다. 안내에 나오는 `extra.eas.projectId`를 `app.config.ts`에 직접 넣는다.
2. EAS 대시보드의 Environment variables에서 `preview`와 `production` 환경에 넣는다: `EXPO_PUBLIC_API_BASE_URL`(배포한 API의 https 주소), `EXPO_PUBLIC_SITE_URL`(Web 주소), `EXPO_PUBLIC_MAPBOX_TOKEN`, `EXPO_PUBLIC_CONTACT_EMAIL`. 모두 앱 안에 보이는 공개 값이다. Mapbox 토큰은 Web과 따로 앱용 공개 토큰을 만들어 두면 하나를 바꿔도 다른 쪽이 멈추지 않는다.
3. 시험용 APK: `npx eas-cli@latest build --platform android --profile preview`. 빌드 페이지의 링크로 휴대폰에 설치한다.
4. Play용 AAB: `npx eas-cli@latest build --platform android --profile production`. Play Console에서 앱을 만들고 첫 AAB는 직접 올린다. 그 뒤로는 서비스 계정 키를 연결해 `npx eas-cli@latest submit --platform android --profile production`(내부 테스트 트랙).
5. Play Console에 적는 것:
   - 앱 이름 Queenstown Local, 패키지 `com.queenstownlocal.app`
   - 개인정보 처리방침: `https://<Web 주소>/privacy`
   - 계정 삭제: `https://<Web 주소>/account/delete`, 앱 안에서는 More → Delete account
   - 데이터 보안: 수집하는 것은 이메일 주소(계정)와 위치(대략 · 정확, 앱 기능, 서버에 저장하지 않음)와 저장한 장소(앱 기능). 제3자와 공유하지 않는다. 전송은 암호화된다(https). 계정 삭제를 요청할 수 있다.
   - 광고 없음, 콘텐츠 등급 설문, 대상 연령

## 구조

```text
app.config.ts             이름, package id(com.queenstownlocal.app), plugin, 개발 빌드의 http 허용
src/app                   화면 (Expo Router: 파일이 곧 화면이다. 테스트를 여기에 두지 않는다)
src/app/(tabs)            Map / Explore / More 탭
src/app/search.tsx        Search (?q=), 탭 위에 쌓인다
src/app/places, events, notices   상세 ([slug].tsx), 탭 위에 쌓인다
src/api                   API 호출 (Backend를 바로 부른다)
src/map                   Map 탭: 칩, Marker, 요약 카드, "View on map". MapView만 @rnmapbox/maps를 다룬다.
src/places                Explore와 Search의 가까운 순 목록 (usePlaceList)
src/detail                Place / Event / Notice 상세와 그 상태(로딩, 다시 시도, 없음)
src/links                 전화, 웹사이트, 길찾기, 공유 (Linking, Share)
src/geo                   위치 권한과 현재 위치. App 전체가 VisitorPositionProvider로 같은 답을 쓴다.
src/auth                  로그인, 가입, Favorite. Refresh Token은 expo-secure-store에 둔다.
src/local                 Notice의 유형, Official, 기간
src/ui                    칩, 검색창, 상태 안내, 이미지, 색
src/i18n, src/messages    화면 문구
```

## 알아 둘 것

- **11주차에 네이티브 모듈(`expo-secure-store`)이 들어왔다.** 그 전의 개발 빌드에는 없으므로 `npm run android`로 한 번 다시 빌드한다. 그 뒤로는 Metro만 띄우면 된다.
- **로그인은 기기에 남는다.** Refresh Token은 기기의 보안 저장소에, Access Token은 메모리에만 둔다. 앱을 껐다 켜도 로그인되어 있다. Log out은 서버의 Refresh Token도 무효로 만든다.
- **하트를 누르다 로그인하러 가면** 로그인한 뒤 돌아와 저장까지 끝난다(m-login 1번).

- **패키지의 lock 파일은 저장소 루트에서 만든다.** App과 Web이 같은 React 19.3.0을 쓰므로 npm은 React를 루트에 한 벌만 둔다. `mobile`에서 `npx expo install --fix`를 하면 npm이 `expo-modules-core`를 `node_modules/expo/node_modules` 안에 두어 Jest가 찾지 못할 수 있다. 그때는 `package-lock.json`을 되돌리고 루트에서 `npm install`한다.
- **지도 SDK 없이 정할 수 있는 것은 `shared`에 있다.** GeoJSON 변환, 영역, Marker의 key는 Web과 같은 함수(`shared/src/map`)를 쓴다. Marker 요청 훅(`src/map/useMarkers.ts`)은 Web의 것과 규칙이 같다.
- **위치 권한은 App이 시작할 때 한 번 묻는다.** Web은 버튼을 누를 때 묻는다(docs/03-user-flow.md, "Web과 App의 차이"). Map과 Explore는 같은 답을 쓴다(`VisitorPositionProvider`). 서비스 지역 밖이거나 거부했으면 지도는 Queenstown에 남고, Explore는 Queenstown 중심에서 가까운 순이며 거리가 없다.
- **Map의 상태는 URL이 아니라 화면에 있다.** Web은 필터와 선택을 URL에 두지만, App의 Map 탭은 상세가 위에 쌓여도 살아 있으므로 그대로 남는다. "View on map"만 `/?place=`(`event`, `notice`)로 Map 탭에 와서 그 Marker를 고르고 파라미터를 지운다.
- **Local 탭은 없다(Should).** Notice와 Event는 지도의 칩과 Marker로 들어간다.
- **날짜와 링크 규칙은 `shared`에 있다.** 일시와 기간(`formatEventWhen`, `noticePeriod`), 걸 수 있는 전화번호와 열 수 있는 URL(`telHref`, `httpUrl`), 검색어(`normalizeQuery`)는 Web과 같은 함수다.
- **React Native의 `URLSearchParams`는 브라우저의 것과 다르다.** 일부 메서드가 없다. 쿼리는 손으로 만든다(`src/api/map.ts`).
- **테스트는 React Native Testing Library 14다.** `render`, `renderHook`, `renderRouter`, `act`, `fireEvent`, `rerender`, `unmount`는 async라 `await`한다. `await render`는 바로 답하는 요청까지 끝내므로, loading을 볼 테스트는 응답을 손으로 준다. `renderRouter`는 가짜 타이머를 켠다. 그 테스트의 `waitFor`에는 바로 답하는 확인을 준다. `await`하는 확인이면 `waitFor`가 끝난 뒤에도 타이머를 돌리던 `act`가 남아 다음 테스트를 깨뜨린다.
- **이 환경의 프록시에서는 `npx expo install`이 Expo 서버에 닿지 못할 수 있다.** 그때는 `node_modules/expo/bundledNativeModules.json`의 버전으로 `npm install -w mobile`한다.
