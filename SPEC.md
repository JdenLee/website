# Personal Portfolio Website — V1 Specification

## 1. Project Overview

Create a minimal personal portfolio website that serves as a centralized representation of my personal background, experiences, projects, and contact information.

Version 1 is primarily a structural and visual prototype. Its purpose is to establish the fundamental layout, navigation system, content organization, and overall user experience before introducing actual portfolio content or more sophisticated visual elements.

The website should feel like a personal digital space rather than a conventional scrolling portfolio or commercial landing page.

For this version, use placeholder information and mock content wherever actual personal information has not been provided.

Do not prioritize elaborate visual design, animations, illustrations, or decorative elements at this stage.

## 2. Core Design Principles

- Minimal and understated appearance.
- Clean and intentional use of whitespace.
- Consistent layout across all pages.
- Simple and intuitive navigation.
- Horizontally centered primary content.
- Support for both dark and light themes.
- Fixed overall website layout.
- Clear separation between navigation and page content.
- Easy replacement of placeholder content in future versions.

The website should not feel overcrowded, overly designed, or unnecessarily complex.

Minimalism should be achieved through thoughtful positioning, spacing, and typography rather than excessive use of cards, borders, or decorative containers.

## 3. Overall Website Layout

### 3.1 Global Structure

The website consists of four primary areas:

1. Name and identity element in the top-left corner.
2. Collapsible vertical navigation on the left side.
3. Main content area positioned toward the horizontal center.
4. Light and dark theme switch.

These elements should form a consistent global structure across every page.

Navigating between pages should primarily change the main content area rather than reconstructing the entire visual layout.

### 3.2 Viewport Behavior

The overall website should occupy the available viewport.

The website itself should not behave like a traditional vertically scrolling webpage.

The global layout, name, navigation, and theme switch should remain in their respective positions while visitors interact with page content.

Individual content areas may support vertical scrolling where necessary, particularly on the Experiences and Projects pages.

Scrolling within these content areas should not cause the global website layout to move.

## 4. Name and Identity Element

### 4.1 Positioning

My name should be displayed in the top-left corner of the website.

The name should remain visible across all pages and in both themes.

It should have a clean, understated appearance and should not be presented as an oversized logo or decorative branding element.

### 4.2 Interactive Behavior

My name should function as the toggle for the primary navigation menu.

When the visitor clicks my name:

- If the navigation menu is hidden, it should become visible.
- If the navigation menu is visible, it should become hidden.

The name should remain in the same position regardless of the navigation menu's visibility.

A separate hamburger menu button is not required.

Clicking my name should toggle the menu rather than automatically redirecting the visitor to the Home page.

### 4.3 Visual Treatment

The name should appear as a natural part of the website's typography.

Avoid making it look like a large conventional button.

The exact font, size, weight, and spacing are not yet finalized.

## 5. Primary Navigation

### 5.1 Navigation Items

The navigation should contain exactly four primary items, in the following order:

- Home
- Experiences
- Projects
- Contact

### 5.2 Navigation Position

The navigation should be located on the left side of the website.

The menu items should be arranged vertically.

The navigation group as a whole should be vertically centered within the available viewport.

The menu should not appear as a dropdown directly beneath my name.

Instead, my name acts as the toggle for a separate navigation group positioned along the vertically centered left side of the website.

### 5.3 Navigation Appearance

The navigation should be visually minimal.

- Menu items should primarily consist of text.
- Items should have consistent vertical spacing.
- The currently selected page should be identifiable.
- Navigation should not require a large visible sidebar container.
- Avoid unnecessary icons, borders, backgrounds, or decorative elements.
- Navigation should remain visually secondary to the main page content.

The exact active and hover styles are left open.

### 5.4 Expanded State

When the menu is expanded:

- All four navigation items should be visible.
- The items should appear in their designated left-side position.
- The main content should remain readable and unobstructed.
- The name should remain visible in the top-left corner.

### 5.5 Collapsed State

When the menu is collapsed:

- All four navigation items should be hidden.
- The name should remain visible and interactive.
- The currently selected page should remain unchanged.
- The main content should remain accessible.
- The website should retain its minimal appearance.

### 5.6 Navigation Stability

Opening or closing the navigation should not cause significant or distracting movement of the main content.

The primary content should be positioned with sufficient consideration for the navigation's expanded state.

The navigation should never overlap text, links, experience entries, project entries, or other primary content.

The initial expanded or collapsed state has not yet been finalized.

## 6. Main Content Area

### 6.1 Horizontal Positioning

The primary content of every page should be horizontally centered within the usable website area.

The layout must account for the space occupied by the left-side navigation.

The content should not extend into the navigation's designated area when the navigation is expanded.

Horizontal centering refers to the positioning of the overall content group. Individual text elements within that group do not necessarily need to be center-aligned.

For example, a horizontally centered experience list may contain left-aligned text.

### 6.2 Vertical Positioning

Vertical positioning may vary depending on the purpose of each page.

The Home and Contact pages should feel balanced within the viewport.

The Experiences and Projects pages should provide sufficient vertical space for their respective lists.

Exact vertical alignment is not yet finalized.

### 6.3 Content Width

The main content area should have a readable and intentional width.

Avoid stretching text across the entire screen.

The content should have sufficient separation from the left-side navigation and the edges of the viewport.

### 6.4 Content Stability

The main content area should occupy a generally consistent horizontal position across all four pages.

Switching pages or toggling the navigation should not make the website feel structurally inconsistent.

## 7. Theme System

### 7.1 Supported Themes

The website must support two visual themes:

- Dark theme
- Light theme

Both themes should be fully functional in Version 1.

### 7.2 Dark Theme

The dark theme should use a predominantly dark background with appropriately contrasting text and interactive elements.

The appearance should be minimal, neutral, and understated.

Avoid introducing neon colors, gradients, glowing elements, or futuristic visual effects at this stage.

### 7.3 Light Theme

The light theme should use a predominantly light background with appropriately contrasting text and interactive elements.

The light theme should retain the same minimal visual identity as the dark theme.

### 7.4 Theme Switch

Provide a visible and accessible control that allows visitors to switch between the two themes.

The theme switch should:

- Be available across all pages.
- Change the appearance of the entire website.
- Update the background, text, navigation, and other visible elements consistently.
- Preserve the currently selected page.
- Preserve the navigation menu's current visibility.
- Avoid changing the website's layout.

The exact position and visual appearance of the theme switch are not yet finalized.

### 7.5 Theme Consistency

Both themes should share the same:

- Layout
- Typography
- Content hierarchy
- Spacing
- Navigation behavior
- Page structure

The theme switch should change the visual appearance rather than create two separate website designs.

Dark mode may be used as the initial prototype default.

## 8. Home Page

### 8.1 Purpose

The Home page should provide a basic introduction to my identity and background.

For Version 1, it should resemble a simplified professional profile containing the types of introductory information commonly found on LinkedIn.

The Home page should not attempt to establish the final creative direction of the portfolio.

### 8.2 Placeholder Content

Use clearly identifiable templates for personal information that has not yet been provided.

Potential fields include:

- Full name
- Professional or academic headline
- University or current organization
- Field of study
- Current location
- Brief personal introduction
- Professional interests
- Academic interests
- Relevant professional links

Example content structure:

**[Full Name]**

[Professional or Academic Headline]

[University / Organization]

[Location]

**About**

[A brief introduction describing my background, interests, and current professional or academic focus.]

**Interests**

[Interest 1] · [Interest 2] · [Interest 3]

**Links**

[LinkedIn] · [GitHub] · [Resume]

These fields are placeholders and should not be interpreted as finalized content.

### 8.3 Layout

The Home page content should be grouped together and horizontally centered within the main content area.

The content should remain concise and should fit comfortably within the viewport.

The information should be organized using simple typography and spacing.

Avoid unnecessarily separating each piece of information into individual cards or boxes.

Empty space is acceptable.

### 8.4 Scope

Do not introduce:

- Large hero illustrations
- Decorative backgrounds
- Animated visual elements
- Interactive artwork
- Profile statistics
- Elaborate personal branding
- Unrequested personal photographs

The Home page is intentionally provisional and will be redesigned or expanded in future versions.

## 9. Experiences Page

### 9.1 Purpose

The Experiences page should demonstrate how professional, academic, research, and organizational experiences could eventually be presented.

For Version 1, the primary goal is to evaluate the layout and content organization.

### 9.2 Mock Content

Generate several fictional experience entries for demonstration purposes.

The mock experiences should resemble realistic professional or academic portfolio entries without representing them as my actual experiences.

Each entry may include:

- Organization name
- Position or role
- Location
- Start and end dates
- Brief description
- Example responsibilities or contributions

Use varied description lengths to demonstrate how the layout accommodates different amounts of information.

### 9.3 Presentation

Experiences should be displayed in a simple vertical list.

Each entry should be distinguishable through spacing and text hierarchy.

Organization names, positions, dates, and descriptions should be easy to identify.

Avoid elaborate timeline graphics, oversized cards, decorative icons, or complex interactive elements.

The list should be horizontally centered within the main content area while maintaining readable text alignment.

### 9.4 Scrolling Behavior

The Experiences content area may be vertically scrollable.

If the experience list exceeds the available vertical space:

- Visitors should be able to scroll through the list.
- The global website layout should remain fixed.
- The name should remain in the top-left corner.
- The navigation should remain in its designated position.
- The theme switch should remain accessible.
- Experience entries should not overlap other interface elements.

Include enough mock entries to demonstrate and evaluate the scrolling behavior.

## 10. Projects Page

### 10.1 Purpose

The Projects page should demonstrate how personal, academic, and technical projects could eventually be presented.

Its structure should be substantially similar to the Experiences page during Version 1.

### 10.2 Mock Content

Generate several fictional project entries for demonstration purposes.

Each project entry may include:

- Project name
- Project category
- Brief description
- Relevant technologies or subject areas
- Project date or duration
- Example repository link
- Example demonstration link

Mock projects should be sufficiently varied to demonstrate how the layout handles different types and lengths of content.

They should not be represented as my actual completed projects.

### 10.3 Presentation

Projects should be displayed in a simple vertical list.

The page should share the same fundamental layout, spacing, and information hierarchy as the Experiences page.

Avoid introducing a separate complex visual design for projects.

Project entries should be horizontally centered as a content group and should remain unobstructed by the navigation.

Do not introduce project thumbnails, interactive previews, elaborate cards, or detailed case studies.

### 10.4 Scrolling Behavior

The Projects content area may be vertically scrollable.

The scrolling behavior should follow the same principles as the Experiences page.

Include enough mock projects to demonstrate how the page behaves when the list exceeds the available viewport space.

## 11. Contact Page

### 11.1 Purpose

The Contact page should provide a simple location for future contact information and professional links.

### 11.2 Placeholder Content

Include templates for:

- Email address
- LinkedIn profile
- GitHub profile
- Additional relevant links, if necessary

Do not invent actual personal contact information.

### 11.3 Layout

The contact information should be grouped together and horizontally centered within the main content area.

The page should remain minimal and should fit comfortably within the viewport.

A contact form is not required.

## 12. Shared Page Behavior

All pages should maintain the same global website structure.

When navigating between pages:

- My name should remain in the top-left corner.
- The navigation should remain in its designated position.
- The selected theme should remain unchanged.
- The active navigation item should update appropriately.
- The main content should change to reflect the selected page.
- Content should not overlap the navigation.
- The website should not introduce unnecessary layout shifts.

The navigation menu's visibility should not be unnecessarily reset when switching pages.

## 13. Responsive Layout

The website should account for different viewport dimensions.

The primary desktop layout should establish the intended relationship between the top-left name, vertically centered navigation, and horizontally centered main content.

On smaller screens:

- Text should remain readable.
- Navigation should remain accessible.
- Content should not overlap.
- The theme switch should remain accessible.
- Important content should not be clipped or hidden.
- Content areas should remain usable.

The exact mobile-specific navigation and layout behavior will be determined separately.

Do not compromise readability merely to force every piece of content into a small viewport.

## 14. Accessibility and Usability

- The name-based navigation toggle should be keyboard accessible.
- Navigation items should support keyboard interaction.
- The theme switch should be keyboard accessible.
- Text should have sufficient contrast in both themes.
- Interactive elements should have identifiable focus states.
- Scrollable content areas should remain accessible.
- The current page and menu state should be understandable.
- Hidden navigation items should not interfere with normal interaction.

## 15. Visual Direction and Scope Exclusions

Version 1 should remain intentionally barebones.

Do not introduce:

- ASCII-inspired artwork
- Data science or machine learning illustrations
- Botanical visual elements
- Decorative animations
- Animated backgrounds
- Particle effects
- Three-dimensional elements
- Complex page transitions
- Custom cursor effects
- Excessive card-based layouts
- Elaborate timelines
- Gradients or unnecessary visual effects
- Additional primary pages

These elements may be explored in future versions but are outside the current scope.

The website should prioritize establishing a usable layout over developing a distinctive artistic identity.

## 16. Placeholder Content Guidelines

The website is a prototype rather than a finalized representation of my background.

- Use templates for personal information.
- Generate mock experiences.
- Generate mock projects.
- Use placeholder contact information.
- Do not assume actual personal achievements, affiliations, or qualifications.
- Make placeholder content easy to identify and replace.
- Include enough sample content to evaluate spacing, typography, scrolling, and layout consistency.

The mock content exists to demonstrate what the website could look like once actual information is added.

## 17. V1 Acceptance Criteria

Version 1 is complete when:

- My name appears in the top-left corner across all pages.
- Clicking my name toggles the navigation menu.
- The navigation items are vertically arranged.
- The navigation group is vertically centered on the left side.
- Home, Experiences, Projects, and Contact are accessible.
- The currently selected page is identifiable.
- Primary page content is horizontally centered.
- The expanded navigation does not overlap page content.
- Opening and closing the navigation does not introduce distracting layout shifts.
- Both light and dark themes are functional.
- A theme switch is available across all pages.
- The Home page contains basic professional-profile templates.
- The Experiences page contains mock experience entries.
- The Projects page contains mock project entries.
- The Contact page contains placeholder contact information.
- Experiences and Projects support vertical content scrolling.
- The overall website layout remains fixed during content scrolling.
- All pages maintain a consistent, minimal appearance.
- No unnecessary decorative or experimental visual elements have been introduced.

## 18. Decisions Intentionally Left Open

- Exact color palettes
- Typography
- Font sizes and weights
- Navigation spacing
- Main content width
- Exact vertical positioning of page content
- Initial navigation visibility
- Theme switch placement and appearance
- Theme preference persistence
- Mobile-specific layout
- Final personal information
- Final experience content
- Final project content
- Future artistic direction

These decisions should remain flexible during Version 1.

## 19. Implementation Independence

This specification describes the desired website appearance, structure, functionality, and behavior.

It does not prescribe a particular framework, programming language, library, styling system, hosting provider, or technical architecture.

Implementation decisions are left to the developer.

Where a visual decision has not been explicitly specified, use a simple and restrained default suitable for an initial prototype.

Avoid introducing additional features or unnecessary complexity beyond the requirements of this specification.