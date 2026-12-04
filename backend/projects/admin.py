from django.contrib import admin

from .models import AlphabetSymbol, Project, State, Transition

admin.site.register(Project)
admin.site.register(State)
admin.site.register(AlphabetSymbol)
admin.site.register(Transition)
