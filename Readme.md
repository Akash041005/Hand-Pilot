# HandPilot - Gesture-Based Computer Control System

## 1. Project Overview

**Project Name:** HandPilot  
**Project Type:** Desktop Application (Electron)  
**Core Feature Summary:** A gesture-based computer control system that allows users to control their computer using hand gestures captured through the laptop webcam.  
**Target Users:** Users who want hands-free computer control, accessibility users, presentation users

## 2. UI/UX Specification

### 2.1 Window Model

- **Main Window:** Semi-transparent overlay window (frameless, always on top)
  - Dimensions: 320x240 camera preview (resizable)
  - Position: Bottom-right corner by default
  - Draggable and resizable
- **Settings Window:** Standard window for configuration
- **System Tray:** Background operation with tray icon

### 2.2 Visual Design

**Color Palette:**
- Primary: `#00D9FF` (Cyan - active gesture indicator)
- Secondary: `#1A1A2E` (Dark blue - background)
- Accent: `#00FF88` (Green - success state)
- Warning: `#FF6B6B` (Red - error/disabled)
- Surface: `#16213E` (Dark surface)
- Text Primary: `#FFFFFF`
- Text Secondary: `#8892B0`

**Typography:**
- Font Family: 'Inter', 'Segoe UI', system-ui
- Headings: 16px bold
- Body: 12px regular
- Small: 10px

**Visual Effects:**
- Window opacity: 85%
- Border radius: 12px
- Box shadow: 0 8px 32px rgba(0, 0, 0, 0.4)
- Gesture indicator glow: 0 0 10px with gesture color

### 2.3 Components

**Camera Preview Panel:**
- Live webcam feed display
- Hand skeleton overlay (21 landmarks)
- Gesture label display
- FPS counter
- Status indicator (tracking/not tracking)

**States:**
- Idle: Minimal display, dimmed
- Active: Full display, highlighted skeleton
- Disabled: Red border, "Camera Off" label

**System Tray:**
- Context menu: Start/Stop, Settings, Exit
- Icon changes based on active state

## 3. Functional Specification

### 3.1 Core Features

#### 3.1.1 Camera Engine
- Capture frames from webcam at 30 FPS
- Support multiple cameras (default: first available)
- Resolution: 640x480 for performance
- Frame preprocessing for MediaPipe

#### 3.1.2 Hand Tracking Engine
- MediaPipe Hands integration
- Single hand detection (primary)
- Two hand detection (for zoom gestures)
- 21 landmark detection per hand
- Real-time tracking at 20-30 FPS

#### 3.1.3 Gesture Recognition Engine
Landmark positions analyzed:
- Wrist (0)
- Thumb tip (4)
- Index finger tip (8)
- Middle finger tip (12)
- Ring finger tip (16)
- Pinky tip (20)

**Gestures to recognize:**
1. **Cursor Movement** - Index finger extended, others curled
2. **Click (Pinch)** - Thumb tip touches index finger tip
3. **Drag** - Pinch hold (0.5s threshold)
4. **Scroll** - Index + middle extended, others curled
5. **Screenshot** - All 5 fingers extended (open palm)
6. **Window Switch Right** - Right hand wave right
7. **Window Switch Left** - Left hand wave left
8. **Pinch Zoom** - Two hands, distance change between index fingers
9. **Split Screen** - Left hand fist

#### 3.1.4 Action Mapping
| Gesture | Action |
|---------|--------|
| Index finger move | Move cursor |
| Thumb + Index pinch | Left click |
| Pinch hold | Drag |
| Scroll gesture move | Vertical scroll |
| Open palm | Screenshot (Win+Shift+S) |
| Right hand wave right | Alt+Tab |
| Left hand wave left | Alt+Shift+Tab |
| Two hand pinch spread | Ctrl +/- (zoom) |
| Left fist | Toggle split screen mode |

### 3.2 User Interactions

1. **Start Application** → Camera activates → Overlay appears
2. **Perform Gesture** → System recognizes → Action executes
3. **Settings** → Configure sensitivity, enable/disable gestures
4. **Minimize to Tray** → Continue running in background

### 3.3 Data Flow

```
Webcam → Camera Engine → Frame Buffer
                              ↓
                        MediaPipe Hands
                              ↓
                        Landmark Data
                              ↓
                    Gesture Recognition
                              ↓
                    Action Mapper → RobotJS → OS
```

### 3.4 Key Modules

**Main Process (main.js):**
- Window management
- System tray
- IPC communication
- Global shortcuts

**Renderer (renderer.js):**
- Camera capture (getUserMedia)
- Canvas rendering
- Gesture visualization
- UI updates

**Gesture Engine (gestures/):**
- gestureDetector.js - Core gesture recognition
- cursorController.js - Cursor movement with smoothing
- actionMapper.js - Gesture to action mapping

**Utils:**
- screenMapper.js - Coordinate transformation
- smoothingFilter.js - Cursor smoothing

### 3.5 Edge Cases

- No camera available: Show error, disable tracking
- Multiple people in frame: Track rightmost hand only
- Hand leaves frame: Stop cursor movement, release drag
- Rapid gestures: Debounce (100ms minimum between actions)
- Low light: Show warning, attempt to continue

## 4. Acceptance Criteria

### 4.1 Success Conditions

1. ✓ Application starts and displays camera overlay
2. ✓ Hand detection works at 20+ FPS
3. ✓ Cursor moves with index finger
4. ✓ Pinch gesture triggers click
5. ✓ Pinch hold triggers drag
6. ✓ Scroll gesture works
7. ✓ Screenshot gesture works
8. ✓ Window switching gestures work
9. ✓ Two-hand zoom works
10. ✓ System tray functionality works
11. ✓ Application can be minimized/closed from tray

### 4.2 Visual Checkpoints

1. Camera preview displays correctly
2. Hand skeleton renders on detected hand
3. Gesture label updates in real-time
4. Overlay window is semi-transparent
5. System tray icon appears
6. All UI elements are readable

### 4.3 Performance Targets

- Frame processing: < 50ms per frame
- Cursor response: < 100ms latency
- Gesture recognition: 20-30 FPS
- Memory usage: < 500MB
- CPU usage: < 30% on modern hardware
